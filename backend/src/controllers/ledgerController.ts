import { Request, Response } from "express";
import mongoose from "mongoose";
import LedgerEntry from "../models/LedgerEntry";
import Customer from "../models/Customer";
import Invoice from "../models/Invoice";
import InventoryLot from "../models/InventoryLot";
import { recalculateCustomerTotals } from "./customerController";

// Generate Unique Voucher Number
const generateVoucherNumber = async (prefix: string): Promise<string> => {
  const cleanPrefix = prefix.toUpperCase().trim();
  const dateStr = new Date().toISOString().slice(2, 7).replace("-", ""); // YYMM
  const lastEntry = await LedgerEntry.findOne({
    voucher: { $regex: new RegExp(`^${cleanPrefix}-${dateStr}`) },
  })
    .sort({ createdAt: -1 })
    .lean();

  let seq = 1;
  if (lastEntry && lastEntry.voucher) {
    const parts = lastEntry.voucher.split("-");
    const lastSeq = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastSeq)) seq = lastSeq + 1;
  }
  return `${cleanPrefix}-${dateStr}-${String(seq).padStart(4, "0")}`;
};

export const getLedgerEntries = async (req: Request, res: Response): Promise<void> => {
  try {
    const { party, partyId, voucherType, startDate, endDate, includeCancelled } = req.query;
    const filter: any = {};

    if (includeCancelled !== "true") {
      filter.isCancelled = { $ne: true };
    }
    if (partyId) {
      filter.$or = [{ partyId: String(partyId) }, { party: String(party) }];
    } else if (party) {
      filter.$or = [{ party: String(party) }, { account: String(party) }];
    }
    if (voucherType && voucherType !== "all") {
      filter.voucherType = voucherType;
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = String(startDate);
      if (endDate) filter.date.$lte = String(endDate);
    }

    const rawEntries = await LedgerEntry.find(filter).lean();
    rawEntries.sort((a: any, b: any) => {
      const tA = getEntryEpoch(a);
      const tB = getEntryEpoch(b);
      return tB - tA; // descending for general list
    });
    res.json(rawEntries || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Helper: Normalize date and createdAt to millisecond epoch for accurate chronology
const getEntryEpoch = (entry: any): number => {
  if (entry.createdAt) {
    const t = new Date(entry.createdAt).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  const dStr = String(entry.date || "").trim();
  if (dStr.includes("/")) {
    const parts = dStr.split("/");
    if (parts.length === 3) {
      const [d, m, y] = parts;
      const t = new Date(`${y}-${m}-${d}`).getTime();
      if (!isNaN(t)) return t;
    }
  } else if (dStr) {
    const t = new Date(dStr).getTime();
    if (!isNaN(t)) return t;
  }
  return 0;
};

export const getCustomerKhata = async (req: Request, res: Response): Promise<void> => {
  try {
    const partyName = req.params.partyName || req.query.partyName;
    const partyId = req.query.partyId ? String(req.query.partyId) : undefined;

    if (!partyName && !partyId) {
      res.status(400).json({ error: "Party name or partyId is required" });
      return;
    }

    const nameRegex = partyName ? new RegExp(`^${String(partyName).replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") : null;
    const orConditions: any[] = [];
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      orConditions.push({ partyId: String(partyId) });
    }
    if (nameRegex) {
      orConditions.push({ party: nameRegex });
      orConditions.push({ account: nameRegex });
    }
    const query: any = { $or: orConditions, isCancelled: { $ne: true } };

    // Fetch ledger entries (excluding cancelled/deleted ones)
    const entries = await LedgerEntry.find(query).lean();

    // Sort forward strictly by chronological epoch timestamp
    entries.sort((a: any, b: any) => getEntryEpoch(a) - getEntryEpoch(b));

    // Compute Running Balances (Cash ₹ & Fine Gold Grams)
    let runningVal = 0;
    let runningGoldVal = 0;
    const khataEntries = entries.map((e) => {
      if (!e.isCancelled) {
        const dr = Number(e.debit) || 0;
        const cr = Number(e.credit) || 0;
        runningVal = Math.round((runningVal + dr - cr) * 100) / 100;

        const gDr = Number(e.goldDebit) || 0;
        const gCr = Number(e.goldCredit) || 0;
        runningGoldVal = Math.round((runningGoldVal + gDr - gCr) * 1000) / 1000;
      }
      const balType = runningVal > 0 ? "Lena Hai" : runningVal < 0 ? "Dena Hai" : "Settled";
      const goldBalType = runningGoldVal > 0 ? "Gold Lena" : runningGoldVal < 0 ? "Gold Dena" : "Gold Settled";
      return {
        ...e,
        runningBalance: Math.abs(runningVal),
        balanceType: balType,
        runningGoldBalance: Math.abs(runningGoldVal),
        goldBalanceType: goldBalType,
      };
    });

    res.json({
      partyName,
      netOutstanding: runningVal,
      balanceType: runningVal > 0 ? "Lena Hai" : runningVal < 0 ? "Dena Hai" : "Settled",
      netGoldBalance: runningGoldVal,
      goldBalanceType: runningGoldVal > 0 ? "Gold Lena" : runningGoldVal < 0 ? "Gold Dena" : "Gold Settled",
      totalEntries: khataEntries.length,
      entries: khataEntries.reverse(), // latest first for display
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Receive Payment / Jama Voucher
export const createJamaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { partyName, partyId, amount, date, paymentMode, referenceNo, notes, allocatedInvoiceIds, createdBy } = req.body;

    if (!partyName || !amount || Number(amount) <= 0) {
      res.status(400).json({ error: "Party name and valid payment amount are required" });
      return;
    }

    const payAmt = Number(amount);
    const vNo = await generateVoucherNumber("JAM");
    const vDate = date || new Date().toISOString().split("T")[0];

    // Find party
    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const currentBal = customerDoc ? customerDoc.outstanding : 0;
    const newBal = Math.round((currentBal - payAmt) * 100) / 100;
    const balType = newBal > 0 ? "Lena Hai" : newBal < 0 ? "Dena Hai" : "Settled";

    // Build Entry
    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: `Jama (Credit Received) via ${paymentMode || "Cash"} ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`,
      debit: 0,
      credit: payAmt,
      balance: Math.abs(newBal),
      balanceType: balType,
      voucherType: "Jama",
      paymentMode: paymentMode || "Cash",
      referenceNo: referenceNo || "",
      allocatedInvoiceIds: allocatedInvoiceIds || [],
      notes: notes || "",
      createdBy: createdBy || "System Admin",
      auditTrail: [
        {
          action: "Jama Voucher Created",
          performedBy: createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Jama payment of ₹${payAmt} received via ${paymentMode || "Cash"}`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    // Partial/Full Invoice Allocation Updates
    if (allocatedInvoiceIds && Array.isArray(allocatedInvoiceIds) && allocatedInvoiceIds.length > 0) {
      let remainingCredit = payAmt;
      for (const invId of allocatedInvoiceIds) {
        if (remainingCredit <= 0) break;
        const inv = await Invoice.findById(invId);
        if (inv) {
          const due = Number(inv.balanceDue !== undefined ? inv.balanceDue : inv.total || 0);
          const payTowards = Math.min(remainingCredit, due);
          const newDue = Math.max(0, Math.round((due - payTowards) * 100) / 100);
          inv.balanceDue = newDue;
          inv.status = newDue === 0 ? "PAID" : "PARTIAL";
          await inv.save();
          remainingCredit -= payTowards;
        }
      }
    }

    // Recalculate customer total
    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: "Jama Receipt Voucher created successfully",
      voucher: savedEntry,
      newOutstanding: newBal,
      balanceType: balType,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Make Payment / Diya Voucher
export const createDiyaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { partyName, partyId, amount, date, paymentMode, referenceNo, notes, createdBy } = req.body;

    if (!partyName || !amount || Number(amount) <= 0) {
      res.status(400).json({ error: "Party name and valid payment amount are required" });
      return;
    }

    const payAmt = Number(amount);
    const vNo = await generateVoucherNumber("DIY");
    const vDate = date || new Date().toISOString().split("T")[0];

    // Find party
    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const currentBal = customerDoc ? customerDoc.outstanding : 0;
    const newBal = Math.round((currentBal + payAmt) * 100) / 100;
    const balType = newBal > 0 ? "Lena Hai" : newBal < 0 ? "Dena Hai" : "Settled";

    // Build Entry
    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: `Diya (Debit Payment) via ${paymentMode || "Cash"} ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`,
      debit: payAmt,
      credit: 0,
      balance: Math.abs(newBal),
      balanceType: balType,
      voucherType: "Diya",
      paymentMode: paymentMode || "Cash",
      referenceNo: referenceNo || "",
      notes: notes || "",
      createdBy: createdBy || "System Admin",
      auditTrail: [
        {
          action: "Diya Voucher Created",
          performedBy: createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Diya payment of ₹${payAmt} made via ${paymentMode || "Cash"}`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    // Recalculate customer total
    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: "Diya Payment Voucher created successfully",
      voucher: savedEntry,
      newOutstanding: newBal,
      balanceType: balType,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Receive Fine Gold / Gold Jama Voucher (grams)
export const createGoldJamaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { partyName, partyId, grossWeight, purity, date, notes, createdBy } = req.body;

    if (!partyName || !grossWeight || Number(grossWeight) <= 0) {
      res.status(400).json({ error: "Party name and valid gross weight in grams are required" });
      return;
    }

    const gross = Number(grossWeight);
    const pur = Number(purity) || 100;
    const fine = Math.round(((gross * pur) / 100) * 1000) / 1000;
    const vNo = await generateVoucherNumber("G-JAM");
    const vDate = date || new Date().toISOString().split("T")[0];

    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: `Gold Jama (Credit Deposit) - ${gross}g @ ${pur}% (${fine}g Fine Gold) ${notes ? `- ${notes}` : ""}`,
      debit: 0,
      credit: 0,
      metalType: "Gold",
      grossWeight: gross,
      purity: pur,
      fineWeight: fine,
      goldDebit: 0,
      goldCredit: fine,
      voucherType: "Gold Jama",
      notes: notes || "",
      createdBy: createdBy || "System Admin",
      auditTrail: [
        {
          action: "Gold Jama Voucher Created",
          performedBy: createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Received ${fine}g Fine Gold (${gross}g @ ${pur}%)`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: `Fine Gold Jama of ${fine}g recorded successfully`,
      voucher: savedEntry,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Give / Issue Fine Gold / Gold Diya Voucher (grams)
export const createGoldDiyaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { partyName, partyId, grossWeight, purity, date, notes, createdBy } = req.body;

    if (!partyName || !grossWeight || Number(grossWeight) <= 0) {
      res.status(400).json({ error: "Party name and valid gross weight in grams are required" });
      return;
    }

    const gross = Number(grossWeight);
    const pur = Number(purity) || 100;
    const fine = Math.round(((gross * pur) / 100) * 1000) / 1000;
    const vNo = await generateVoucherNumber("G-DIY");
    const vDate = date || new Date().toISOString().split("T")[0];

    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: `Gold Diya (Debit Issue) - ${gross}g @ ${pur}% (${fine}g Fine Gold) ${notes ? `- ${notes}` : ""}`,
      debit: 0,
      credit: 0,
      metalType: "Gold",
      grossWeight: gross,
      purity: pur,
      fineWeight: fine,
      goldDebit: fine,
      goldCredit: 0,
      voucherType: "Gold Diya",
      notes: notes || "",
      createdBy: createdBy || "System Admin",
      auditTrail: [
        {
          action: "Gold Diya Voucher Created",
          performedBy: createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Issued ${fine}g Fine Gold (${gross}g @ ${pur}%)`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: `Fine Gold Diya of ${fine}g recorded successfully`,
      voucher: savedEntry,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Bhaav Kaat / Gold Rate Fixing Voucher (Convert Gold grams <-> Cash ₹)
export const createBhaavKaatVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { partyName, partyId, fineWeight, ratePerGram, conversionType, date, notes, createdBy } = req.body;

    if (!partyName || !fineWeight || !ratePerGram) {
      res.status(400).json({ error: "Party name, fine gold weight and rate per gram are required" });
      return;
    }

    const fine = Number(fineWeight);
    const rate = Number(ratePerGram);
    const totalAmt = Math.round(fine * rate * 100) / 100;
    const isGoldToCash = conversionType !== "CashToGold"; // Default GoldToCash
    const vNo = await generateVoucherNumber("B-KAT");
    const vDate = date || new Date().toISOString().split("T")[0];

    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: isGoldToCash
        ? `Bhaav Kaat (Gold Rate Cut) - Converted ${fine}g Fine Gold @ ₹${rate}/g to ₹${totalAmt} Cash`
        : `Bhaav Kaat (Gold Rate Cut) - Converted ₹${totalAmt} Cash @ ₹${rate}/g to ${fine}g Fine Gold`,
      debit: isGoldToCash ? totalAmt : 0,
      credit: isGoldToCash ? 0 : totalAmt,
      metalType: "Gold",
      fineWeight: fine,
      ratePerGram: rate,
      goldDebit: isGoldToCash ? 0 : fine,
      goldCredit: isGoldToCash ? fine : 0,
      voucherType: "Bhaav Kaat",
      notes: notes || "",
      createdBy: createdBy || "System Admin",
      auditTrail: [
        {
          action: "Bhaav Kaat Rate Cut Voucher Created",
          performedBy: createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Fixed rate for ${fine}g Gold @ ₹${rate}/g = ₹${totalAmt}`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: `Bhaav Kaat voucher recorded for ${fine}g @ ₹${rate}/g (Total ₹${totalAmt})`,
      voucher: savedEntry,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Universal Dual-Mode Payment Settlement Voucher (Amount vs Metal)
export const createPaymentSettlementVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      partyName,
      partyId,
      mode, // "AMOUNT" | "METAL"
      settlementType, // AMOUNT: "AMOUNT_AND_GOLD" (Rate Cut) | "AMOUNT_ONLY", METAL: "METAL_ONLY" | "METAL_AND_CASH" (Rate Fix)
      amount,
      paymentMode, // "Cash" | "Bank" | "UPI" | "Cheque"
      ratePerGram,
      grossWeight,
      purity,
      fineWeight,
      metalType, // "Gold" | "Silver"
      date,
      referenceNo,
      notes,
      allocatedInvoiceIds,
      createdBy,
    } = req.body;

    if (!partyName) {
      res.status(400).json({ error: "Party name is required" });
      return;
    }

    // Find party doc
    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const vDate = date || new Date().toISOString().split("T")[0];
    const userCreatedBy = createdBy || "Wholesale Manager";
    const selectedMetal = metalType || "Gold";

    let vNo = "";
    let cashCredit = 0;
    let goldCredit = 0;
    let particulars = "";
    let voucherType = "Jama";

    if (mode === "AMOUNT") {
      const payAmt = Number(amount) || 0;
      if (payAmt <= 0) {
        res.status(400).json({ error: "Valid payment amount is required" });
        return;
      }
      cashCredit = payAmt;

      if (settlementType === "AMOUNT_AND_GOLD") {
        const rate = Number(ratePerGram);
        if (!rate || rate <= 0) {
          res.status(400).json({ error: "Gold rate per gram is required for Bhaav Kaat settlement" });
          return;
        }
        // Calculate equivalent fine weight if not explicitly passed
        const calculatedFine = Number(fineWeight) > 0 
          ? Number(fineWeight) 
          : Math.round((payAmt / rate) * 1000) / 1000;
        goldCredit = calculatedFine;
        vNo = await generateVoucherNumber("JAM-BKT");
        voucherType = "Jama (Bhaav Kaat)";
        particulars = `Jama Payment of ₹${payAmt.toLocaleString("en-IN")} via ${paymentMode || "Cash"} with Bhaav Kaat @ ₹${rate}/g (Deducted ${calculatedFine}g Fine Gold) ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
      } else {
        // AMOUNT_ONLY
        vNo = await generateVoucherNumber("JAM");
        voucherType = "Jama";
        particulars = `Jama Payment of ₹${payAmt.toLocaleString("en-IN")} via ${paymentMode || "Cash"} (Cash Only Settlement) ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
      }
    } else if (mode === "METAL") {
      const gross = Number(grossWeight) || 0;
      const pur = Number(purity) || 100;
      const fine = Number(fineWeight) > 0 ? Number(fineWeight) : Math.round(((gross * pur) / 100) * 1000) / 1000;

      if (fine <= 0) {
        res.status(400).json({ error: "Valid metal gross weight or fine weight is required" });
        return;
      }
      goldCredit = fine;

      if (settlementType === "METAL_AND_CASH") {
        const rate = Number(ratePerGram);
        if (!rate || rate <= 0) {
          res.status(400).json({ error: "Rate per gram is required to calculate cash value" });
          return;
        }
        const cashVal = Math.round(fine * rate * 100) / 100;
        cashCredit = cashVal;
        vNo = await generateVoucherNumber("G-JAM-RT");
        voucherType = "Gold Jama (Rate Fix)";
        particulars = `${selectedMetal} Jama - Received ${fine}g Fine ${selectedMetal} (${gross}g @ ${pur}%) & Credited ₹${cashVal.toLocaleString("en-IN")} Cash @ ₹${rate}/g ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
      } else {
        // METAL_ONLY
        vNo = await generateVoucherNumber("G-JAM");
        voucherType = "Gold Jama";
        particulars = `${selectedMetal} Jama - Received ${fine}g Fine ${selectedMetal} (${gross}g @ ${pur}%) (Pure Metal Khata Settlement) ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
      }
    } else {
      res.status(400).json({ error: "Invalid settlement mode. Must be AMOUNT or METAL" });
      return;
    }

    const currentCashBal = customerDoc ? customerDoc.outstanding : 0;
    const newCashBal = Math.round((currentCashBal - cashCredit) * 100) / 100;
    const cashBalType = newCashBal > 0 ? "Lena Hai" : newCashBal < 0 ? "Dena Hai" : "Settled";

    const currentGoldBal = customerDoc ? customerDoc.goldBalance || 0 : 0;
    const newGoldBal = Math.round((currentGoldBal - goldCredit) * 1000) / 1000;
    const goldBalType = newGoldBal > 0 ? "Gold Lena" : newGoldBal < 0 ? "Gold Dena" : "Gold Settled";

    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars,
      debit: 0,
      credit: cashCredit,
      balance: Math.abs(newCashBal),
      balanceType: cashBalType,
      metalType: selectedMetal,
      grossWeight: Number(grossWeight) || 0,
      purity: Number(purity) || 100,
      fineWeight: goldCredit,
      ratePerGram: Number(ratePerGram) || 0,
      goldDebit: 0,
      goldCredit: goldCredit,
      goldBalance: Math.abs(newGoldBal),
      goldBalanceType: goldBalType,
      voucherType,
      paymentMode: mode === "AMOUNT" ? paymentMode || "Cash" : "Other",
      referenceNo: referenceNo || "",
      allocatedInvoiceIds: allocatedInvoiceIds || [],
      notes: notes || "",
      createdBy: userCreatedBy,
      auditTrail: [
        {
          action: `Payment Settlement Voucher Created (${mode} / ${settlementType})`,
          performedBy: userCreatedBy,
          timestamp: new Date().toISOString(),
          details: `Settled Cash: ₹${cashCredit}, Gold: ${goldCredit}g for ${partyName}`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    // Partial/Full Invoice Allocation Updates if cash payment was made
    if (cashCredit > 0 && allocatedInvoiceIds && Array.isArray(allocatedInvoiceIds) && allocatedInvoiceIds.length > 0) {
      let remainingCredit = cashCredit;
      for (const invId of allocatedInvoiceIds) {
        if (remainingCredit <= 0) break;
        const inv = await Invoice.findById(invId);
        if (inv) {
          const due = Number(inv.balanceDue !== undefined ? inv.balanceDue : inv.total || 0);
          const payTowards = Math.min(remainingCredit, due);
          const newDue = Math.max(0, Math.round((due - payTowards) * 100) / 100);
          inv.balanceDue = newDue;
          inv.status = newDue === 0 ? "PAID" : "PARTIAL";
          await inv.save();
          remainingCredit -= payTowards;
        }
      }
    }

    // Recalculate customer total dynamically
    let updatedCustomerTotals = null;
    if (customerDoc) {
      updatedCustomerTotals = await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: "Payment Settlement voucher created successfully",
      voucher: savedEntry,
      newOutstanding: updatedCustomerTotals?.outstanding ?? newCashBal,
      newGoldBalance: updatedCustomerTotals?.goldBalance ?? newGoldBal,
      cashBalType,
      goldBalType,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Give Gold Item (Issue Jewellery Item / Lot directly to Customer Khata)
export const createGiveGoldItemVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      partyName,
      partyId,
      inventoryLotId,
      itemDetails,
      accountingMode, // "Cash" | "Gold" | "Both"
      date,
      notes,
      createdBy,
    } = req.body;

    if (!partyName || !itemDetails) {
      res.status(400).json({ error: "Party name and item details are required" });
      return;
    }

    const item = itemDetails || {};
    const gross = Number(item.grossWeight || 0);
    const stone = Number(item.stoneWeight || item.lessWeight || 0);
    const net = Number(item.netWeight || gross - stone || 0);
    const tunch = Number(item.tunch || item.purityPercent || 91.6);
    const wstg = Number(item.wstg || 0);

    // Fine weight = Net Weight * (Tunch + Wastage) / 100
    const fineWt = Number(item.goldFineWeight || Math.round(((net * (tunch + wstg)) / 100) * 1000) / 1000);
    const rate = Number(item.ratePerGram || 0);
    const metalVal = Math.round(fineWt * rate * 100) / 100;

    let makingVal = 0;
    const mkCharge = Number(item.makingCharge || item.labourRate || 0);
    const mkType = item.makingChargeType || "Per Gram";
    if (mkType === "Per Gram") makingVal = Math.round(net * mkCharge * 100) / 100;
    else if (mkType === "Per Piece" || mkType === "Flat") makingVal = mkCharge;
    else if (mkType === "Percentage") makingVal = Math.round(((metalVal * mkCharge) / 100) * 100) / 100;

    const otherVal = Number(item.otherCharges || 0);
    const totalItemAmt = Number(item.totalAmount || metalVal + makingVal + otherVal);

    const vNo = await generateVoucherNumber("G-ITM");
    const vDate = date || new Date().toISOString().split("T")[0];

    // Find party doc
    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    // Decrement inventory stock if lot ID or lot barcode provided
    let inventoryDeducted = false;
    if (inventoryLotId || item.lotId || item.barcode || item.lot) {
      const queryFilter: any = {};
      if (inventoryLotId && mongoose.Types.ObjectId.isValid(inventoryLotId)) {
        queryFilter._id = inventoryLotId;
      } else if (item.lotId && mongoose.Types.ObjectId.isValid(item.lotId)) {
        queryFilter._id = item.lotId;
      } else if (item.lot) {
        queryFilter.lot = item.lot;
      } else if (item.barcode) {
        queryFilter.barcode = item.barcode;
      }

      const invLot = await InventoryLot.findOne(queryFilter);
      if (invLot) {
        if (invLot.pieces && invLot.pieces > 0) {
          invLot.pieces -= 1;
        }
        if (invLot.currentGrossWeight && invLot.currentGrossWeight >= gross) {
          invLot.currentGrossWeight = Math.max(0, invLot.currentGrossWeight - gross);
        }
        if (invLot.currentNetWeight && invLot.currentNetWeight >= net) {
          invLot.currentNetWeight = Math.max(0, invLot.currentNetWeight - net);
        }
        if (invLot.pieces === 0) {
          invLot.status = "Sold / Issued to Customer";
        }
        await invLot.save();
        inventoryDeducted = true;
      }
    }

    const mode = accountingMode || "Cash";
    let cashDebit = 0;
    let goldDr = 0;

    if (mode === "Cash") {
      cashDebit = totalItemAmt;
    } else if (mode === "Gold") {
      goldDr = fineWt;
      cashDebit = makingVal + otherVal;
    } else if (mode === "Both") {
      goldDr = fineWt;
      cashDebit = totalItemAmt;
    }

    const detailedItemData = {
      ...item,
      grossWeight: gross,
      stoneWeight: stone,
      netWeight: net,
      tunch,
      wstg,
      goldFineWeight: fineWt,
      ratePerGram: rate,
      metalValue: metalVal,
      makingAmount: makingVal,
      totalAmount: totalItemAmt,
      inventoryDeducted,
    };

    const newEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: `Given Gold Item: ${item.itemName || "Jewellery Item"} [Tag #${item.barcode || item.lot || "CUSTOM"}] — Gross: ${gross}g, Net: ${net}g (${item.purity || `${tunch}%`}), Fine: ${fineWt}g`,
      debit: cashDebit,
      credit: 0,
      metalType: "Gold",
      grossWeight: gross,
      purity: tunch,
      fineWeight: fineWt,
      ratePerGram: rate,
      goldDebit: goldDr,
      goldCredit: 0,
      voucherType: "Give Gold Item",
      itemDetails: detailedItemData,
      notes: notes || `Item Barcode: ${item.barcode || "N/A"}. ${inventoryDeducted ? "Stock deducted from Inventory." : ""}`,
      createdBy: createdBy || "Wholesale Manager",
      auditTrail: [
        {
          action: "Give Gold Item Voucher Created",
          performedBy: createdBy || "Wholesale Manager",
          timestamp: new Date().toISOString(),
          details: `Issued ${item.itemName || "Gold Item"} (Gross: ${gross}g, Net: ${net}g, Fine: ${fineWt}g, Total ₹${totalItemAmt}) to ${partyName}`,
        },
      ],
    });

    const savedEntry = await newEntry.save();

    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json({
      message: `Gold Item "${item.itemName || "Item"}" issued to ${partyName} successfully!`,
      voucher: savedEntry,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// General Business Transaction (Credit Sale, Cash Sale, Purchase, Returns, Notes, Adjustments)
export const createTransactionVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      partyName,
      partyId,
      voucherType, // Credit Sale, Cash Sale, Purchase, Sales Return, Purchase Return, Advance Received, Advance Paid, Credit Note, Debit Note, Manual Adjustment
      amount,
      debit,
      credit,
      date,
      particulars,
      linkedInvoiceId,
      linkedInvoiceNo,
      notes,
      createdBy,
    } = req.body;

    if (!partyName || (!amount && !debit && !credit)) {
      res.status(400).json({ error: "Party name and transaction amount are required" });
      return;
    }

    const vType = voucherType || "Manual Adjustment";
    let dr = Number(debit || 0);
    let cr = Number(credit || 0);

    if (!dr && !cr && amount) {
      const amt = Number(amount);
      if (vType === "Credit Sale" || vType === "Sales Return" || vType === "Advance Paid" || vType === "Debit Note" || vType === "Diya") {
        dr = vType === "Sales Return" ? 0 : amt;
        cr = vType === "Sales Return" ? amt : 0;
      } else {
        cr = amt;
        dr = 0;
      }
    }

    // Prefix mapping
    const prefixMap: Record<string, string> = {
      "Credit Sale": "SAL",
      "Cash Sale": "CSL",
      Purchase: "PUR",
      "Sales Return": "SRT",
      "Purchase Return": "PRT",
      "Advance Received": "ADV",
      "Advance Paid": "ADP",
      "Credit Note": "CRN",
      "Debit Note": "DBN",
      "Manual Adjustment": "ADJ",
    };

    const prefix = prefixMap[vType] || "VCH";
    const vNo = await generateVoucherNumber(prefix);
    const vDate = date || new Date().toISOString().split("T")[0];

    // Find party
    let customerDoc = null;
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      customerDoc = await Customer.findById(partyId);
    }
    if (!customerDoc) {
      customerDoc = await Customer.findOne({ name: partyName });
    }

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId: customerDoc ? String(customerDoc._id) : partyId || "",
      account: partyName,
      particulars: particulars || `${vType} - ${linkedInvoiceNo ? `Invoice #${linkedInvoiceNo}` : ""}`,
      debit: dr,
      credit: cr,
      voucherType: vType,
      linkedInvoiceId: linkedInvoiceId || "",
      linkedInvoiceNo: linkedInvoiceNo || "",
      notes: notes || "",
      createdBy: createdBy || "System Admin",
      auditTrail: [
        {
          action: `${vType} Voucher Created`,
          performedBy: createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Recorded ${vType} (Debit: ₹${dr}, Credit: ₹${cr})`,
        },
      ],
    });

    const saved = await entry.save();

    if (customerDoc) {
      await recalculateCustomerTotals(customerDoc.name, String(customerDoc._id));
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Cancel Ledger Entry (Non-Destructive)
export const cancelLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id;
    const { cancelledReason, cancelledBy } = req.body;

    const entry = await LedgerEntry.findById(id);
    if (!entry) {
      res.status(404).json({ error: "Ledger entry not found" });
      return;
    }

    if (entry.isCancelled) {
      res.status(400).json({ error: "Transaction is already cancelled" });
      return;
    }

    entry.isCancelled = true;
    entry.cancelledAt = new Date().toISOString();
    entry.cancelledReason = cancelledReason || "Cancelled by user";
    entry.updatedBy = cancelledBy || "System Admin";

    if (!entry.auditTrail) entry.auditTrail = [];
    entry.auditTrail.push({
      action: "Transaction Cancelled",
      performedBy: cancelledBy || "System Admin",
      timestamp: new Date().toISOString(),
      details: `Cancelled reason: ${cancelledReason || "N/A"}. Financial effect reversed.`,
    });

    await entry.save();

    // Recalculate customer balance cleanly
    if (entry.party) {
      await recalculateCustomerTotals(entry.party, entry.partyId);
    }

    res.json({ message: "Transaction cancelled successfully without loss of audit history", entry });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Customer Statement Generator
export const getCustomerStatement = async (req: Request, res: Response): Promise<void> => {
  try {
    const { partyName, partyId, startDate, endDate } = req.query;

    if (!partyName && !partyId) {
      res.status(400).json({ error: "Party name or partyId is required" });
      return;
    }

    const query: any = { isCancelled: { $ne: true } };
    if (partyId && mongoose.Types.ObjectId.isValid(String(partyId))) {
      query.$or = [{ partyId: String(partyId) }, { party: String(partyName) }, { account: String(partyName) }];
    } else {
      query.$or = [{ party: String(partyName) }, { account: String(partyName) }];
    }

    const allEntries = await LedgerEntry.find(query).sort({ date: 1, createdAt: 1 }).lean();

    const sDate = startDate ? String(startDate) : "1970-01-01";
    const eDate = endDate ? String(endDate) : "2099-12-31";

    let openingBal = 0;
    const statementEntries: any[] = [];

    for (const e of allEntries) {
      const dr = Number(e.debit) || 0;
      const cr = Number(e.credit) || 0;

      if (e.date < sDate) {
        openingBal += dr - cr;
      } else if (e.date >= sDate && e.date <= eDate) {
        statementEntries.push(e);
      }
    }

    let running = openingBal;
    let periodDebit = 0;
    let periodCredit = 0;

    const formattedEntries = statementEntries.map((e) => {
      const dr = Number(e.debit) || 0;
      const cr = Number(e.credit) || 0;
      periodDebit += dr;
      periodCredit += cr;
      running = Math.round((running + dr - cr) * 100) / 100;
      return {
        ...e,
        runningBalance: Math.abs(running),
        balanceType: running > 0 ? "Lena Hai" : running < 0 ? "Dena Hai" : "Settled",
      };
    });

    const closingBal = Math.round((openingBal + periodDebit - periodCredit) * 100) / 100;

    // Party Details
    const customer = await Customer.findOne({ name: partyName }).lean();

    res.json({
      customer,
      partyName,
      startDate: sDate,
      endDate: eDate,
      openingBalance: Math.abs(openingBal),
      openingBalanceType: openingBal > 0 ? "Lena Hai" : openingBal < 0 ? "Dena Hai" : "Settled",
      periodTotalDebit: Math.round(periodDebit * 100) / 100,
      periodTotalCredit: Math.round(periodCredit * 100) / 100,
      closingBalance: Math.abs(closingBal),
      closingBalanceType: closingBal > 0 ? "Lena Hai" : closingBal < 0 ? "Dena Hai" : "Settled",
      entries: formattedEntries,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Customer Financial Reports & Ageing Analysis
export const getCustomerReports = async (req: Request, res: Response): Promise<void> => {
  try {
    const customers = await Customer.find().lean();
    const allLedger = await LedgerEntry.find({ isCancelled: { $ne: true } }).lean();

    const now = new Date();

    let totalReceivableLena = 0;
    let totalPayableDena = 0;
    let totalJama = 0;
    let totalDiya = 0;

    const outstandingList: any[] = [];
    const lenaList: any[] = [];
    const denaList: any[] = [];

    const ageing = {
      bucket0_30: 0,
      bucket31_60: 0,
      bucket61_90: 0,
      bucket90Plus: 0,
    };

    customers.forEach((c) => {
      const net = c.outstanding || 0;
      if (net > 0) {
        totalReceivableLena += net;
        lenaList.push(c);
        outstandingList.push({ ...c, indicator: "Lena Hai" });
      } else if (net < 0) {
        totalPayableDena += Math.abs(net);
        denaList.push(c);
        outstandingList.push({ ...c, indicator: "Dena Hai" });
      }

      totalJama += c.totalJama || 0;
      totalDiya += c.totalDiya || 0;
    });

    // Compute Ageing for Receivables based on latest unpaid transactions
    allLedger.forEach((entry) => {
      if (entry.debit > 0 && entry.date) {
        const txDate = new Date(entry.date);
        const diffDays = Math.floor((now.getTime() - txDate.getTime()) / (1000 * 3600 * 24));
        if (diffDays <= 30) ageing.bucket0_30 += entry.debit;
        else if (diffDays <= 60) ageing.bucket31_60 += entry.debit;
        else if (diffDays <= 90) ageing.bucket61_90 += entry.debit;
        else ageing.bucket90Plus += entry.debit;
      }
    });

    res.json({
      summary: {
        totalCustomers: customers.length,
        totalReceivableLena: Math.round(totalReceivableLena * 100) / 100,
        totalPayableDena: Math.round(totalPayableDena * 100) / 100,
        netBalance: Math.round((totalReceivableLena - totalPayableDena) * 100) / 100,
        totalJama: Math.round(totalJama * 100) / 100,
        totalDiya: Math.round(totalDiya * 100) / 100,
      },
      ageing,
      outstandingReport: outstandingList,
      lenaHaiReport: lenaList,
      denaHaiReport: denaList,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = { ...req.body };
    if (!data.voucher && data.vno) data.voucher = data.vno;
    if (!data.vno && data.voucher) data.vno = data.voucher;
    if (!data.party && data.account) data.party = data.account;
    if (!data.account && data.party) data.account = data.party;

    const entry = await LedgerEntry.create(data);
    if (entry.party) {
      await recalculateCustomerTotals(entry.party, entry.partyId);
    }
    res.status(201).json(entry);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const deleted = await LedgerEntry.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Ledger entry not found" });
      return;
    }
    
    const UniversalLedgerEntry = (await import("../models/UniversalLedgerEntry")).default;
    await UniversalLedgerEntry.deleteMany({
      $or: [
        { referenceId: String(deleted._id) },
        { referenceId: deleted.voucher },
        { referenceNumber: deleted.voucher },
        { referenceNumber: deleted.vno },
      ],
    });

    if (deleted.party) {
      await recalculateCustomerTotals(deleted.party, deleted.partyId);
    }
    res.json({ message: "Ledger entry deleted", id: req.params.id });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};


// Universal Live Ledger API Handler
export const getUniversalLedgerController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { LedgerService } = await import("../services/LedgerService");
    const result = await LedgerService.getLedger({
      tenantId: (req.query.tenantId as string) || "default-tenant",
      module: req.query.module as string,
      subModule: req.query.subModule as string,
      partyId: req.query.partyId as string,
      partyName: req.query.partyName as string,
      productId: req.query.productId as string,
      transactionType: req.query.transactionType as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      search: req.query.search as string,
      page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
      limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 100,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Live Ledger Reconciliation API Handler
export const reconcileUniversalLedgerController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { LedgerService } = await import("../services/LedgerService");
    const { module = "INVENTORY", targetId } = req.query;
    const result = await LedgerService.reconcileModule({
      tenantId: (req.query.tenantId as string) || "default-tenant",
      module: module as any,
      targetId: targetId as string,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// User & Admin System Audit Trail API Handler
export const getAuditTrailController = async (req: Request, res: Response): Promise<void> => {
  try {
    const AuditLog = (await import("../models/AuditLog")).default;
    const logs = await AuditLog.find({ tenantId: (req.query.tenantId as string) || "default-tenant" })
      .sort({ timestamp: -1 })
      .limit(200)
      .lean();
    res.json(logs || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

