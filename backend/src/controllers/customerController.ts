import mongoose from "mongoose";
import { Request, Response } from "express";
import Customer from "../models/Customer";
import LedgerEntry from "../models/LedgerEntry";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import Invoice from "../models/Invoice";
import { ensureDBConnected } from "../config/db";
import { CustomerLedgerPostingService } from "../services/CustomerLedgerPostingService";

// Helper: Synchronize Customer Invoices against received payments (FIFO Allocation)
export const syncCustomerInvoices = async (partyName: string, partyId?: string) => {
  try {
    if (!partyName) return;
    const cleanName = partyName.trim();
    const nameRegex = new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i");

    // 1. Fetch all customer invoices in chronological order
    const invoices = await Invoice.find({
      $or: [
        { party: nameRegex },
        { partyName: nameRegex },
      ],
    }).sort({ createdAt: 1, date: 1 });

    if (!invoices || invoices.length === 0) return;

    // 2. Fetch customer's ledger entries to get net payment received
    const orConditions: any[] = [
      { party: nameRegex },
      { account: nameRegex },
    ];
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      orConditions.push({ partyId: String(partyId) });
    }

    const entries = await LedgerEntry.find({
      isCancelled: { $ne: true },
      $or: orConditions,
    }).sort({ createdAt: 1, date: 1 }).lean();

    let totalDebit = 0;
    let totalCredit = 0;
    for (const e of entries) {
      totalDebit += Number(e.debit) || 0;
      totalCredit += Number(e.credit) || 0;
    }

    // Net customer balance = totalDebit - totalCredit
    // Positive means customer owes money (Lena Hai).
    // Total invoiced across all invoices:
    const totalInvoiced = invoices.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
    const netOutstanding = Math.max(0, Math.round((totalDebit - totalCredit) * 100) / 100);

    // Total cash payments received towards invoices
    let remainingPaymentPool = Math.max(0, Math.round((totalInvoiced - netOutstanding) * 100) / 100);

    // 3. Check for any explicitly allocated invoices first (via allocatedInvoiceIds)
    const explicitAllocations = new Map<string, number>();
    for (const e of entries) {
      if (e.credit && e.credit > 0 && Array.isArray(e.allocatedInvoiceIds) && e.allocatedInvoiceIds.length > 0) {
        let entryCredit = Number(e.credit);
        for (const targetId of e.allocatedInvoiceIds) {
          const tid = String(targetId);
          explicitAllocations.set(tid, (explicitAllocations.get(tid) || 0) + entryCredit);
        }
      }
    }

    // 4. Allocate payment pool across invoices (FIFO)
    for (const inv of invoices) {
      const invId = String(inv._id);
      const invNo = String(inv.no || inv.billNo || "");
      const invTotal = Number(inv.total) || 0;

      let allocatedForThis = 0;
      if (explicitAllocations.has(invId)) {
        allocatedForThis = explicitAllocations.get(invId)!;
      } else if (explicitAllocations.has(invNo)) {
        allocatedForThis = explicitAllocations.get(invNo)!;
      }

      // If explicit allocation covered it or partially, account for it
      let payTowards = Math.min(invTotal, Math.max(allocatedForThis, remainingPaymentPool));
      payTowards = Math.round(payTowards * 100) / 100;

      const newBalanceDue = Math.max(0, Math.round((invTotal - payTowards) * 100) / 100);
      inv.balanceDue = newBalanceDue;

      if (newBalanceDue === 0) {
        inv.status = "Paid";
      } else if (payTowards > 0) {
        inv.status = "Partial";
      } else {
        inv.status = "Unpaid";
      }

      await inv.save();

      remainingPaymentPool = Math.max(0, Math.round((remainingPaymentPool - payTowards) * 100) / 100);
    }
  } catch (err) {
    console.error("[syncCustomerInvoices Error]", err);
  }
};

// Helper: Recalculate party outstanding & totals from Ledger
export const recalculateCustomerTotals = async (partyName: string, partyId?: string) => {
  try {
    const totals = await CustomerLedgerPostingService.recalculateTotals(partyName, partyId);
    // Keep customer invoices in sync with the payment balance
    await syncCustomerInvoices(partyName, partyId);
    return {
      outstanding: totals.cashBalance,
      goldBalance: totals.goldBalance,
      silverBalance: totals.silverBalance,
      totalSales: totals.totalSales,
      totalPurchases: totals.totalPurchases,
      totalJama: totals.totalJama,
      totalDiya: totals.totalDiya,
      totalGoldReceived: totals.totalGoldReceived,
      totalGoldIssued: totals.totalGoldIssued,
      totalSilverReceived: totals.totalSilverReceived,
      totalSilverIssued: totals.totalSilverIssued,
    };
  } catch (err) {
    console.error("[recalculateCustomerTotals Error]", err);
    return null;
  }
};

export const getCustomers = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await ensureDBConnected();
    }
    const { status, type, group, q } = req.query;
    const filter: any = {};

    if (status && status !== "all") {
      filter.status = status;
    }
    if (type && type !== "all") {
      filter.type = type;
    }
    if (group && group !== "all") {
      filter.group = group;
    }
    if (q) {
      const searchRegex = new RegExp(String(q).replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&"), "i");
      filter.$or = [
        { name: searchRegex },
        { phone: searchRegex },
        { mobile: searchRegex },
        { city: searchRegex },
        { code: searchRegex },
        { shopName: searchRegex },
      ];
    }

    const customers = await Customer.find(filter).sort({ name: 1 }).lean();
    res.json(customers);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getCustomerById = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let customer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(id).lean();
    }
    if (!customer) {
      customer = await Customer.findOne({ code: id }).lean();
    }
    if (!customer) {
      customer = await Customer.findOne({ name: id }).lean();
    }

    if (!customer) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }

    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const cleanName = (req.body.name || "").trim();
    const cleanPhone = (req.body.phone || req.body.mobile || "").trim().replace(/\D/g, "");

    // Duplicate check by Name (case-insensitive)
    if (cleanName) {
      const existingName = await Customer.findOne({
        name: { $regex: new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") },
      }).lean();
      if (existingName) {
        res.status(400).json({ error: `Customer with name "${(existingName as any).name}" already exists!`, existing: existingName });
        return;
      }
    }

    // Duplicate check by Phone number
    if (cleanPhone && cleanPhone.length >= 10 && cleanPhone !== "—") {
      const existingPhone = await Customer.findOne({
        $or: [{ phone: { $regex: cleanPhone.slice(-10) } }, { mobile: { $regex: cleanPhone.slice(-10) } }],
      }).lean();
      if (existingPhone) {
        res.status(400).json({ error: `Customer with phone number "${cleanPhone}" already exists!`, existing: existingPhone });
        return;
      }
    }

    if (!req.body.code) {
      const lastCust = await Customer.findOne().sort({ createdAt: -1 }).lean();
      let maxNum = 1000;
      if (lastCust && (lastCust as any).code) {
        const match = String((lastCust as any).code).match(/(\d+)/);
        if (match && match[1]) maxNum = parseInt(match[1], 10);
      }
      req.body.code = String(maxNum + 1).padStart(4, "0");
    }

    if (!req.body.type) req.body.type = "Wholesaler";
    if (!req.body.group) req.body.group = "CUSTOMER";
    if (req.body.creditLimit === undefined) req.body.creditLimit = 500000;
    if (req.body.status === undefined) req.body.status = "Active";

    const opAmt = Number(req.body.openingBalance?.amount || req.body.outstanding || 0);
    const opType = req.body.openingBalance?.amountType || req.body.openingBalanceType || "Receivable";
    const initialOutstanding = opType === "Receivable" || opType === "Dr" ? Math.abs(opAmt) : -Math.abs(opAmt);
    req.body.outstanding = initialOutstanding;

    const opGold = Number(req.body.openingBalance?.goldFine || 0);
    const opGoldType = req.body.openingBalance?.goldFineType || "Dr";
    req.body.goldBalance = opGoldType === "Dr" ? Math.abs(opGold) : -Math.abs(opGold);

    const opSilver = Number(req.body.openingBalance?.silverFine || 0);
    const opSilverType = req.body.openingBalance?.silverFineType || "Dr";
    req.body.silverBalance = opSilverType === "Dr" ? Math.abs(opSilver) : -Math.abs(opSilver);

    const newCustomer = new Customer(req.body);
    const saved = await newCustomer.save();

    // Create Initial Opening Balance Ledger Entries (Cash, Gold, Silver)
    await CustomerLedgerPostingService.postOpeningBalance(saved);

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    req.body.updatedBy = req.body.updatedBy || "System Admin";

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await Customer.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await Customer.findOneAndUpdate({ code: id }, req.body, { new: true });
    }

    if (updated) {
      await recalculateCustomerTotals(updated.name, String(updated._id));
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Customer.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Customer.findOneAndDelete({ code: id });
    }

    if (deleted) {
      const cId = String(deleted._id);
      const cName = deleted.name;
      const nameRegex = new RegExp(`^${cName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i");

      // 1. Find all customer invoices and restock inventory lots
      try {
        const InventoryLot = (await import("../models/InventoryLot")).default;
        const StockMovement = (await import("../models/StockMovement")).default;
        const AuditLog = (await import("../models/AuditLog")).default;

        const customerInvoices = await Invoice.find({
          $or: [
            { partyId: cId },
            { partyName: nameRegex },
            { party: nameRegex },
            { "party.name": nameRegex },
            { "party.id": cId },
          ],
        });

        for (const inv of customerInvoices) {
          const invNo = inv.no || (inv as any).invoiceNo;
          // Restock items in inventory
          if (inv.items && Array.isArray(inv.items)) {
            for (const item of inv.items) {
              const lotRef = item.lotNo || item.lot || item.sku || item.barcode || item.name;
              if (lotRef) {
                const lot = await InventoryLot.findOne({
                  $or: [
                    { lot: lotRef },
                    { sku: lotRef },
                    { barcode: lotRef },
                    { name: lotRef },
                  ],
                });
                if (lot) {
                  const pcs = Number(item.pieces || item.quantity || 1);
                  const netWt = Number(item.netWeight || item.weight || 0);
                  const grWt = Number(item.grossWeight || item.weight || netWt);
                  lot.pieces = (lot.pieces || 0) + pcs;
                  lot.availableQuantity = (lot.availableQuantity || 0) + pcs;
                  lot.weight = Math.round(((lot.weight || 0) + netWt) * 1000) / 1000;
                  lot.grossWeight = Math.round(((lot.grossWeight || 0) + grWt) * 1000) / 1000;
                  lot.currentNetWeight = lot.weight;
                  lot.currentGrossWeight = lot.grossWeight;
                  lot.status = "In Stock";
                  await lot.save();
                }
              }
            }
          }

          if (invNo) {
            await StockMovement.deleteMany({ referenceId: invNo });
            await AuditLog.deleteMany({
              $or: [{ referenceId: invNo }, { referenceNumber: invNo }],
            });
          }
        }

        // Delete all customer invoices
        await Invoice.deleteMany({
          $or: [
            { partyId: cId },
            { partyName: nameRegex },
            { party: nameRegex },
            { "party.name": nameRegex },
            { "party.id": cId },
          ],
        });
      } catch (invErr) {
        console.warn("[deleteCustomer Invoices Cascade Warning]", invErr);
      }

      // 2. Delete all financial and khata ledger entries
      await LedgerEntry.deleteMany({
        $or: [
          { partyId: cId },
          { party: nameRegex },
          { account: nameRegex },
        ],
      });

      // 3. Delete Universal Ledger entries
      await UniversalLedgerEntry.deleteMany({
        $or: [
          { partyId: cId },
          { partyName: nameRegex },
        ],
      });
    }

    res.json({ message: "Customer, invoices, inventory restocked, and linked ledger entries deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};


