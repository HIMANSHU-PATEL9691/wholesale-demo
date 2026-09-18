import mongoose from "mongoose";
import { Request, Response } from "express";
import Invoice from "../models/Invoice";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import Customer from "../models/Customer";
import StockMovement from "../models/StockMovement";
import InventoryAuditLog from "../models/InventoryAuditLog";
import { InventoryService } from "../services/InventoryService";
import { LedgerService } from "../services/LedgerService";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";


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

    // Calculate Net Gold Fine & Cash Changes for Customer Khata
    let netGoldFineChange = 0;
    let netSilverFineChange = 0;

    if (saved && saved.items && Array.isArray(saved.items)) {
      for (const item of saved.items) {
        const tch = Number(item.touch ?? item.tunch ?? 91.6);
        const wst = Number(item.wstg ?? item.wastage ?? 0);
        const nw = Number(item.netWt ?? item.netWeight ?? 0);
        const fine = Number(item.fineGold ?? item.fine ?? (nw * (tch + wst)) / 100);
        const isSilver = (item.unit || "").toLowerCase().includes("silv") || (item.itemName || item.description || "").toLowerCase().includes("silver");
        if (isSilver) {
          netSilverFineChange += fine;
        } else {
          netGoldFineChange += fine;
        }
      }
    }

    const netCashChange = (saved.total || 0) - (saved.cashAmount || 0) - (saved.onlineAmount || 0);
    const partyName = (saved.party || saved.partyName || "").trim();

    // Update Customer Khata Running Balance in Database
    if (partyName) {
      const customerDoc = await Customer.findOne({
        $or: [
          { name: { $regex: new RegExp(`^${partyName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
          { code: partyName }
        ],
      });

      if (customerDoc) {
        if (!customerDoc.runningBalance) {
          customerDoc.runningBalance = { goldFine: 0, silverFine: 0, amount: 0 };
        }
        customerDoc.runningBalance.goldFine = (customerDoc.runningBalance.goldFine || 0) + netGoldFineChange;
        customerDoc.runningBalance.silverFine = (customerDoc.runningBalance.silverFine || 0) + netSilverFineChange;
        customerDoc.runningBalance.amount = (customerDoc.runningBalance.amount || 0) + netCashChange;
        customerDoc.outstanding = customerDoc.runningBalance.amount;
        customerDoc.goldBalance = customerDoc.runningBalance.goldFine;
        await customerDoc.save();
      }
    }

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

    // Record Customer & Sales Universal Ledger Entry
    try {
      await LedgerService.recordTransaction({
        tenantId: saved.tenantId || "default-tenant",
        module: "CUSTOMER",
        subModule: "SALES_INVOICE",
        transactionType: "SALE",
        transactionDate: saved.date ? new Date(saved.date) : new Date(),
        referenceType: "INVOICE",
        referenceId: String(saved._id),
        referenceNumber: invNo,
        partyType: "Customer",
        partyId: partyName,
        partyName: partyName || "Walk-in Customer",
        totalAmount: saved.total || 0,
        debitAmount: saved.total || 0,
        creditAmount: (saved.cashAmount || 0) + (saved.onlineAmount || 0),
        fineWeight: netGoldFineChange,
        outFineWeight: netGoldFineChange,
        performedBy: saved.createdBy || "System Admin",
        notes: `Invoice #${invNo} created for ${partyName}`,
        remarks: `Total: ₹${saved.total || 0}, Paid: ₹${(saved.cashAmount || 0) + (saved.onlineAmount || 0)}`,
      });

      await LedgerService.logAudit({
        user: saved.createdBy || "System Admin",
        action: "SALE",
        module: "SALES",
        recordId: invNo,
        recordTitle: `Sales Invoice ${invNo}`,
        newValue: saved,
      });
    } catch (uErr) {
      console.warn("[invoiceController Ledger Warning]", uErr);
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

      // 1. Delete all associated StockMovements & Audit Logs completely from history
      if (invNo) {
        const regex = new RegExp(invNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), "i");
        await StockMovement.deleteMany({
          $or: [
            { referenceId: invNo },
            { referenceId: regex },
            { remarks: regex },
          ],
        });

        await InventoryAuditLog.deleteMany({
          $or: [
            { reference: regex },
            { reference: { $regex: invNo, $options: "i" } },
          ],
        });

        // 2. Delete all associated financial & universal ledger entries for this invoice
        await LedgerEntry.deleteMany({
          $or: [
            { voucher: regex },
            { vno: regex },
            { particulars: regex },
          ],
        });

        await UniversalLedgerEntry.deleteMany({
          $or: [
            { referenceId: String(deleted._id) },
            { referenceId: invNo },
            { referenceId: regex },
            { referenceNumber: invNo },
            { referenceNumber: regex },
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
