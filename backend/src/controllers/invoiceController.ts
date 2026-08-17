import mongoose from "mongoose";
import { Request, Response } from "express";
import Invoice from "../models/Invoice";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import Customer from "../models/Customer";

export const getInvoices = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.json([]);
      return;
    }
    const invoices = await Invoice.find().sort({ _id: -1 }).lean();
    res.json(invoices || []);
  } catch (error) {
    console.error("[getInvoices Error]", error);
    res.json([]);
  }
};

export const createInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const newInvoice = new Invoice(req.body);
    const saved = await newInvoice.save();

    // Auto-deduct inventory lots for items in invoice
    if (saved && saved.items && Array.isArray(saved.items)) {
      for (const item of saved.items) {
        const itemPcs = Number(item.pieces ?? 1);
        const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
        const itemLess = Number(item.lessWeight ?? 0);
        const itemNet = Number(item.netWt ?? 0);

        const queryId = item.lotId || item.lot || "";
        const queryName = (item.itemName || item.description || "").trim().toLowerCase();

        let lot = null;
        if (queryId) {
          lot = await InventoryLot.findOne({ $or: [{ _id: queryId }, { lot: queryId }] });
        }
        if (!lot && queryName) {
          lot = await InventoryLot.findOne({
            $or: [
              { itemName: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              { metal: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } }
            ]
          });
        }

        if (lot) {
          const remPcs = Math.max(0, (Number(lot.pieces) || 1) - itemPcs);
          const remGross = Math.max(0, Number(((Number(lot.grossWeight || lot.weight) || 0) - itemGross).toFixed(3)));
          const remLess = Math.max(0, Number(((Number(lot.lessWeight) || 0) - itemLess).toFixed(3)));
          const remNet = Math.max(0, Number(((Number(lot.weight) || 0) - itemNet).toFixed(3)));
          const newStatus = remPcs <= 0 || remNet <= 0 ? "Out of Stock" : remPcs <= 2 || remNet <= 50 ? "Low Stock" : "In Vault";

          lot.pieces = remPcs;
          lot.grossWeight = remGross;
          lot.lessWeight = remLess;
          lot.weight = remNet;
          lot.status = newStatus;
          await lot.save();
        }
      }
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await Invoice.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await Invoice.findOneAndUpdate(
        { $or: [{ _id: id }, { no: id }, { billNo: id }] },
        req.body,
        { new: true }
      );
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Invoice.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Invoice.findOneAndDelete({ $or: [{ no: id }, { billNo: id }] });
    }

    if (deleted) {
      const invNo = deleted.no || deleted.billNo || id;
      const partyName = deleted.party || deleted.partyName;

      // 1. Delete all associated ledger entries for this invoice
      if (invNo) {
        const regex = new RegExp(invNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), "i");
        await LedgerEntry.deleteMany({
          $or: [
            { voucher: regex },
            { vno: regex },
            { particulars: regex },
          ]
        });
      }

      // 2. Re-sync customer outstanding balance
      if (partyName) {
        const activeInvoices = await Invoice.find({
          $or: [
            { party: partyName },
            { partyName: partyName }
          ]
        });
        const newOutstanding = activeInvoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);
        await Customer.findOneAndUpdate(
          { $or: [{ name: partyName }, { code: partyName }] },
          { outstanding: newOutstanding }
        );
      }
    }

    // Auto-restore inventory lots for items in deleted invoice
    if (deleted && deleted.items && Array.isArray(deleted.items)) {
      for (const item of deleted.items) {
        const itemPcs = Number(item.pieces ?? 1);
        const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
        const itemLess = Number(item.lessWeight ?? 0);
        const itemNet = Number(item.netWt ?? 0);

        const queryId = item.lotId || item.lot || "";
        const queryName = (item.itemName || item.description || "").trim().toLowerCase();

        let lot = null;
        if (queryId) {
          lot = await InventoryLot.findOne({ $or: [{ _id: queryId }, { lot: queryId }] });
        }
        if (!lot && queryName) {
          lot = await InventoryLot.findOne({
            $or: [
              { itemName: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              { metal: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } }
            ]
          });
        }

        if (lot) {
          const revPcs = (Number(lot.pieces) || 0) + itemPcs;
          const revGross = Number(((Number(lot.grossWeight || lot.weight) || 0) + itemGross).toFixed(3));
          const revLess = Number(((Number(lot.lessWeight) || 0) + itemLess).toFixed(3));
          const revNet = Number(((Number(lot.weight) || 0) + itemNet).toFixed(3));
          const newStatus = revPcs <= 2 || revNet <= 50 ? "Low Stock" : "In Vault";

          lot.pieces = revPcs;
          lot.grossWeight = revGross;
          lot.lessWeight = revLess;
          lot.weight = revNet;
          lot.status = newStatus;
          await lot.save();
        }
      }
    }

    res.json({ message: "Invoice deleted", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
