import mongoose from "mongoose";
import { Request, Response } from "express";
import Customer from "../models/Customer";
import LedgerEntry from "../models/LedgerEntry";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import Invoice from "../models/Invoice";
import { ensureDBConnected } from "../config/db";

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
      inv.cashAmount = payTowards;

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
    const nameRegex = partyName ? new RegExp(`^${String(partyName).replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") : null;
    const orConditions: any[] = [];
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      orConditions.push({ partyId: String(partyId) });
    }
    if (nameRegex) {
      orConditions.push({ party: nameRegex });
      orConditions.push({ account: nameRegex });
    }
    const query: any = { isCancelled: { $ne: true }, $or: orConditions };

    const entries = await LedgerEntry.find(query).sort({ date: 1, createdAt: 1 }).lean();

    let totalDebit = 0;
    let totalCredit = 0;
    let totalSales = 0;
    let totalPurchases = 0;
    let totalJama = 0;
    let totalDiya = 0;
    let totalGoldDebit = 0; // Fine gold issued / Dr (grams)
    let totalGoldCredit = 0; // Fine gold received / Cr (grams)

    for (const entry of entries) {
      const dr = Number(entry.debit) || 0;
      const cr = Number(entry.credit) || 0;
      totalDebit += dr;
      totalCredit += cr;

      const gDr = Number(entry.goldDebit) || 0;
      const gCr = Number(entry.goldCredit) || 0;
      totalGoldDebit += gDr;
      totalGoldCredit += gCr;

      const vType = (entry.voucherType || "").toLowerCase();
      if (vType.includes("sale")) totalSales += dr;
      else if (vType.includes("purchase")) totalPurchases += cr;
      else if (vType.includes("jama") || vType.includes("receipt")) totalJama += cr;
      else if (vType.includes("diya") || vType.includes("payment")) totalDiya += dr;
    }

    // Net Outstanding Cash = Total Debit - Total Credit (Positive = Lena, Negative = Dena)
    const netOutstanding = Math.round((totalDebit - totalCredit) * 100) / 100;

    // Net Gold Balance (grams) = Total Gold Debit - Total Gold Credit (Positive = Gold Lena, Negative = Gold Dena)
    const netGoldBalance = Math.round((totalGoldDebit - totalGoldCredit) * 1000) / 1000;

    const updatePayload: any = {
      outstanding: netOutstanding,
      goldBalance: netGoldBalance,
      totalSales: Math.round(totalSales * 100) / 100,
      totalPurchases: Math.round(totalPurchases * 100) / 100,
      totalJama: Math.round(totalJama * 100) / 100,
      totalDiya: Math.round(totalDiya * 100) / 100,
    };

    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      await Customer.findByIdAndUpdate(partyId, updatePayload);
    } else {
      await Customer.findOneAndUpdate({ name: partyName }, updatePayload);
    }

    // Keep customer invoices in sync with the payment balance
    await syncCustomerInvoices(partyName, partyId);

    return updatePayload;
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
        { shopName: searchRegex },
        { phone: searchRegex },
        { mobile: searchRegex },
        { city: searchRegex },
        { gstin: searchRegex },
        { code: searchRegex },
      ];
    }

    const customers = await Customer.find(filter).sort({ createdAt: -1 }).lean();
    res.json(customers || []);
  } catch (error) {
    console.error("[getCustomers Error]", error);
    res.json([]);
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
      res.status(404).json({ error: "Customer not found" });
      return;
    }

    // Recalculate up to date totals
    const totals = await recalculateCustomerTotals((customer as any).name, String((customer as any)._id));
    if (totals) {
      customer = { ...customer, ...totals };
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

    const newCustomer = new Customer(req.body);
    const saved = await newCustomer.save();

    // Create Initial Opening Balance Ledger Entry if non-zero
    if (Math.abs(opAmt) > 0) {
      const vNum = `OPB-${saved.code || saved._id}`;
      const isDr = initialOutstanding > 0;
      await LedgerEntry.create({
        voucher: vNum,
        vno: vNum,
        date: req.body.openingBalance?.balDate || new Date().toISOString().split("T")[0],
        party: saved.name,
        partyId: String(saved._id),
        account: saved.name,
        particulars: `Opening Balance (${isDr ? "Lena Hai / Receivable" : "Dena Hai / Payable"})`,
        debit: isDr ? Math.abs(opAmt) : 0,
        credit: isDr ? 0 : Math.abs(opAmt),
        balance: initialOutstanding,
        balanceType: isDr ? "Lena Hai" : initialOutstanding < 0 ? "Dena Hai" : "Settled",
        voucherType: "Opening Balance",
        notes: req.body.notes || "Account Master Created",
        createdBy: req.body.createdBy || "System Admin",
      });
    }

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
      await LedgerEntry.deleteMany({
        $or: [
          { partyId: cId },
          { party: cName },
          { account: cName },
        ],
      });
      await UniversalLedgerEntry.deleteMany({
        $or: [
          { partyId: cId },
          { partyName: cName },
        ],
      });
    }

    res.json({ message: "Customer and linked ledger entries deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};


