import mongoose from "mongoose";
import { Request, Response } from "express";
import Invoice from "../models/Invoice";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import Customer from "../models/Customer";
import { InventoryService } from "../services/InventoryService";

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
    const invNo = saved.no || saved.billNo || String(saved._id);

    // Auto-deduct inventory & record SALE Stock Movement
    if (saved && saved.items && Array.isArray(saved.items)) {
      for (const item of saved.items) {
        const itemPcs = Number(item.pieces ?? 1);
        const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
        const itemNet = Number(item.netWt ?? 0);
        const queryId = item.lotId || item.lot || "";
        const queryName = (item.itemName || item.description || "").trim().toLowerCase();

        let lot = null;
        if (queryId) {
          lot = await InventoryLot.findOne({ $or: [{ _id: queryId }, { lot: queryId }, { sku: queryId }] });
        }
        if (!lot && queryName) {
          lot = await InventoryLot.findOne({
            $or: [
              { itemName: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              { metal: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
            ],
          });
        }

        if (lot) {
          await InventoryService.recordMovement({
            productId: String(lot._id),
            movementType: "SALE",
            referenceType: "INVOICE",
            referenceId: invNo,
            quantity: itemPcs,
            grossWeight: itemGross,
            netWeight: itemNet,
            rate: item.rate || lot.ratePerGram || 0,
            totalValue: item.amount || (item.rate && itemNet ? item.rate * itemNet : 0),
            remarks: `Sales Invoice ${invNo} to ${saved.party || saved.partyName || "Customer"}`,
            allowNegativeStock: true,
          });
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

      // 1. Reversal logic for cancelled invoice
      await InventoryService.reverseMovement("INVOICE", invNo, "Sales Invoice Deleted/Cancelled");

      // 2. Delete all associated ledger entries for this invoice
      if (invNo) {
        const regex = new RegExp(invNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), "i");
        await LedgerEntry.deleteMany({
          $or: [
            { voucher: regex },
            { vno: regex },
            { particulars: regex },
          ],
        });
      }

      // 3. Re-sync customer outstanding balance
      if (partyName) {
        const activeInvoices = await Invoice.find({
          $or: [
            { party: partyName },
            { partyName: partyName },
          ],
        });
        const newOutstanding = activeInvoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);
        await Customer.findOneAndUpdate(
          { $or: [{ name: partyName }, { code: partyName }] },
          { outstanding: newOutstanding }
        );
      }
    }

    res.json({ message: "Invoice deleted and stock restored", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
