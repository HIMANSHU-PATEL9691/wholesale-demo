import mongoose from "mongoose";
import { Request, Response } from "express";
import Supplier from "../models/Supplier";
import LedgerEntry from "../models/LedgerEntry";
import PurchaseOrder from "../models/PurchaseOrder";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";


// Helper: Recalculate supplier party outstanding & totals from Ledger
export const recalculateSupplierTotals = async (partyName: string, partyId?: string) => {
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

    // Include Purchase Orders if not already in LedgerEntry
    if (nameRegex) {
      const pos = await PurchaseOrder.find({
        supplier: nameRegex,
        status: { $in: ["Received", "Approved", "Confirmed", "Delivered"] },
      }).lean();

      for (const po of pos) {
        const alreadyInLedger = entries.some(
          (e: any) =>
            e.voucher === po.no ||
            e.vno === po.no ||
            e.voucherNo === po.no ||
            (e.particulars && e.particulars.includes(po.no))
        );
        if (!alreadyInLedger) {
          const poAmt = Number(po.amount) || 0;
          const poGold = Number(po.fineGoldWeight || po.weight) || 0;
          totalCredit += poAmt;
          totalGoldCredit += poGold;
        }
      }
    }

    // Net Outstanding Cash = Total Debit - Total Credit (Positive = Lena, Negative = Dena)
    const netOutstanding = Math.round((totalDebit - totalCredit) * 100) / 100;

    // Net Fine Gold Balance (grams) = Total Gold Debit - Total Gold Credit (Positive = Gold Lena, Negative = Gold Dena)
    const netGoldBalance = Math.round((totalGoldDebit - totalGoldCredit) * 1000) / 1000;

    const updatePayload: any = {
      outstanding: netOutstanding,
      fineGoldBalance: netGoldBalance,
    };

    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      await Supplier.findByIdAndUpdate(partyId, updatePayload);
    } else {
      await Supplier.findOneAndUpdate({ name: partyName }, updatePayload);
    }

    return updatePayload;
  } catch (err) {
    console.error("[recalculateSupplierTotals Error]", err);
    return null;
  }
};

export const getSuppliers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, status } = req.query;
    const filter: any = {};
    if (status && status !== "all") {
      filter.status = status;
    }
    if (search) {
      const q = String(search).trim();
      const searchRegex = new RegExp(q, "i");
      filter.$or = [
        { name: searchRegex },
        { firmName: searchRegex },
        { phone: searchRegex },
        { city: searchRegex },
        { gstin: searchRegex },
        { code: searchRegex },
      ];
    }

    const suppliers = await Supplier.find(filter).sort({ createdAt: -1 }).lean();

    const updatedSuppliers = await Promise.all(
      (suppliers || []).map(async (sup: any) => {
        const totals = await recalculateSupplierTotals(sup.name, String(sup._id));
        return totals ? { ...sup, ...totals } : sup;
      })
    );

    res.json(updatedSuppliers || []);
  } catch (error) {
    console.error("[getSuppliers Error]", error);
    res.json([]);
  }
};

export const getSupplierById = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let supplier = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      supplier = await Supplier.findById(id).lean();
    }
    if (!supplier) {
      supplier = await Supplier.findOne({ code: id }).lean();
    }
    if (!supplier) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    // Recalculate up to date totals
    const totals = await recalculateSupplierTotals((supplier as any).name, String((supplier as any)._id));
    if (totals) {
      supplier = { ...supplier, ...totals };
    }

    res.json(supplier);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createSupplier = async (req: Request, res: Response): Promise<void> => {
  try {
    const cleanName = (req.body.name || "").trim();
    const cleanPhone = (req.body.phone || req.body.mobile || "").trim().replace(/\D/g, "");

    // Duplicate check by Name (case-insensitive)
    if (cleanName) {
      const existingName = await Supplier.findOne({
        name: { $regex: new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") },
      }).lean();
      if (existingName) {
        res.status(400).json({ error: `Supplier with name "${(existingName as any).name}" already exists!`, existing: existingName });
        return;
      }
    }

    // Duplicate check by Phone number
    if (cleanPhone && cleanPhone.length >= 10 && cleanPhone !== "—") {
      const existingPhone = await Supplier.findOne({
        $or: [{ phone: { $regex: cleanPhone.slice(-10) } }, { mobile: { $regex: cleanPhone.slice(-10) } }],
      }).lean();
      if (existingPhone) {
        res.status(400).json({ error: `Supplier with phone number "${cleanPhone}" already exists!`, existing: existingPhone });
        return;
      }
    }

    if (!req.body.code) {
      const lastSup = await Supplier.findOne().sort({ createdAt: -1 }).lean();
      let maxNum = 5000;
      if (lastSup && (lastSup as any).code) {
        const match = String((lastSup as any).code).match(/(\d+)/);
        if (match && match[1]) maxNum = parseInt(match[1], 10);
      }
      req.body.code = `SUP-${String(maxNum + 1).padStart(4, "0")}`;
    }

    if (!req.body.type) req.body.type = "Bullion Dealer";
    if (!req.body.group) req.body.group = "SUPPLIER";
    if (req.body.status === undefined) req.body.status = "Active";

    const opAmt = Number(req.body.openingBalance?.amount || req.body.outstanding || 0);
    const opType = req.body.openingBalance?.amountType || req.body.openingCashType || "Dr";
    const initialOutstanding = opType === "Dr" || opType === "Receivable" ? Math.abs(opAmt) : -Math.abs(opAmt);
    req.body.outstanding = initialOutstanding;

    const opGold = Number(req.body.openingBalance?.goldFine || req.body.openingGold || 0);
    const opGoldType = req.body.openingBalance?.goldFineType || req.body.openingGoldType || "Dr";
    const initialGoldBalance = opGoldType === "Dr" ? Math.abs(opGold) : -Math.abs(opGold);
    req.body.fineGoldBalance = initialGoldBalance;

    const newSupplier = new Supplier(req.body);
    const saved = await newSupplier.save();

    // Create Initial Opening Balance Ledger Entry if non-zero
    if (Math.abs(opAmt) > 0 || Math.abs(opGold) > 0) {
      const vNum = `OPB-${saved.code || saved._id}`;
      const isDr = initialOutstanding > 0;
      const isGDr = initialGoldBalance > 0;
      await LedgerEntry.create({
        voucher: vNum,
        vno: vNum,
        date: req.body.openingBalance?.balDate || new Date().toISOString().split("T")[0],
        party: saved.name,
        partyId: String(saved._id),
        account: saved.name,
        particulars: `Supplier Opening Balance (${isDr ? "Lena / Dr" : "Dena / Cr"})`,
        debit: isDr ? Math.abs(opAmt) : 0,
        credit: isDr ? 0 : Math.abs(opAmt),
        goldDebit: isGDr ? Math.abs(opGold) : 0,
        goldCredit: isGDr ? 0 : Math.abs(opGold),
        balance: initialOutstanding,
        balanceType: isDr ? "Lena" : initialOutstanding < 0 ? "Dena" : "Settled",
        voucherType: "Opening Balance",
        notes: req.body.remarks || "Supplier Master Created",
        createdBy: "System Admin",
      });
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateSupplier = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await Supplier.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await Supplier.findOneAndUpdate({ code: id }, req.body, { new: true });
    }

    if (updated) {
      await recalculateSupplierTotals(updated.name, String(updated._id));
    }

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteSupplier = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Supplier.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Supplier.findOneAndDelete({ code: id });
    }

    if (deleted) {
      const sId = String(deleted._id);
      const sName = deleted.name;
      await LedgerEntry.deleteMany({
        $or: [
          { partyId: sId },
          { party: sName },
          { account: sName },
        ],
      });
      await UniversalLedgerEntry.deleteMany({
        $or: [
          { partyId: sId },
          { partyName: sName },
        ],
      });
    }

    res.json({ message: "Supplier and linked ledger entries deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

