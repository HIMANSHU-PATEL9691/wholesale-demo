import mongoose from "mongoose";
import { Request, Response } from "express";
import Supplier from "../models/Supplier";
import LedgerEntry from "../models/LedgerEntry";
import PurchaseOrder from "../models/PurchaseOrder";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import { LedgerService } from "../services/LedgerService";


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
    const query: any = { 
      isCancelled: { $ne: true }, 
      isReversed: { $ne: true },
      sourceType: { $ne: "REVERSAL" },
      $or: orConditions 
    };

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
          const poPaid = Number((po as any).paidAmount !== undefined ? (po as any).paidAmount : po.paymentDetails?.paidAmount) || 0;
          const poGold = Number(po.fineGoldWeight || po.weight) || 0;
          totalCredit += poAmt;
          totalDebit += poPaid;
          totalGoldCredit += poGold;
          const poGoldSettled = poAmt > 0 ? (poPaid / poAmt) * poGold : 0;
          totalGoldDebit += poGoldSettled;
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
      const nameRegex = new RegExp(`^${sName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i");

      // 1. Find all supplier purchase orders and purge inventory lots & stock movements
      try {
        const PurchaseOrder = (await import("../models/PurchaseOrder")).default;
        const InventoryLot = (await import("../models/InventoryLot")).default;
        const StockMovement = (await import("../models/StockMovement")).default;

        const supplierPOs = await PurchaseOrder.find({
          $or: [
            { supplier: nameRegex },
            { "supplierDetails.name": nameRegex },
            { supplierId: sId },
          ],
        });

        for (const po of supplierPOs) {
          const poNo = po.no;
          if (poNo) {
            const lotEscaped = poNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
            await InventoryLot.deleteMany({
              $or: [
                { lot: poNo },
                { lot: new RegExp(`^${lotEscaped}`) },
                { sku: poNo },
                { barcode: poNo },
                { remark: new RegExp(lotEscaped) },
              ],
            });
            await StockMovement.deleteMany({ referenceId: poNo });
          }
        }

        // Delete all purchase orders of this supplier
        await PurchaseOrder.deleteMany({
          $or: [
            { supplier: nameRegex },
            { "supplierDetails.name": nameRegex },
            { supplierId: sId },
          ],
        });
      } catch (poErr) {
        console.warn("[deleteSupplier PO Cascade Warning]", poErr);
      }

      // 2. Delete all ledger entries
      await LedgerEntry.deleteMany({
        $or: [
          { partyId: sId },
          { party: nameRegex },
          { account: nameRegex },
        ],
      });

      // 3. Delete Universal Ledger entries
      await UniversalLedgerEntry.deleteMany({
        $or: [
          { partyId: sId },
          { partyName: nameRegex },
        ],
      });
    }

    res.json({ message: "Supplier, purchase orders, inventory lots, and linked ledger entries deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const recordSupplierSettlement = async (req: Request, res: Response): Promise<void> => {
  try {
    const { supplierId, supplierName, type, amount, fineGoldWeight, date, paymentMode, narration, referenceNo } = req.body;

    let supplier = null;
    if (supplierId && mongoose.Types.ObjectId.isValid(supplierId)) {
      supplier = await Supplier.findById(supplierId);
    }
    if (!supplier && supplierName) {
      supplier = await Supplier.findOne({ name: supplierName });
    }
    if (!supplier) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    const sName = supplier.name;
    const sId = String(supplier._id);
    const vDate = date || new Date().toISOString().split("T")[0];
    const pMode = paymentMode || "Cash";
    const dateStr = new Date().toISOString().slice(2, 7).replace("-", "");

    if (type === "PAYMENT") {
      const payAmt = Number(amount) || 0;
      if (payAmt <= 0) {
        res.status(400).json({ error: "Valid cash payment amount is required" });
        return;
      }

      const count = await LedgerEntry.countDocuments({ voucher: { $regex: `^PAY-SUP-` } });
      const vNo = `PAY-SUP-${dateStr}-${String(count + 1).padStart(4, "0")}`;

      const ledgerEntry = await LedgerEntry.create({
        voucher: vNo,
        vno: vNo,
        date: vDate,
        party: sName,
        partyId: sId,
        account: `${pMode} Account`,
        particulars: narration || `Payment settlement (${pMode}) to ${sName}`,
        debit: payAmt,
        credit: 0,
        balance: 0,
        balanceType: "Settled",
        voucherType: "Payment",
        paymentMode: pMode === "BANK" ? "Bank" : pMode === "ONLINE" ? "UPI" : "Cash",
        referenceNo: referenceNo || "",
        metalType: "Cash",
        sourceType: "SUPPLIER_PAYMENT",
        sourceId: sId,
        notes: narration || "Supplier Cash Settlement",
        createdBy: "System Admin",
      });

      try {
        await LedgerService.recordTransaction({
          tenantId: "default-tenant",
          module: "SUPPLIER",
          subModule: "SETTLEMENT",
          transactionType: "PAYMENT",
          transactionDate: new Date(vDate),
          referenceType: "SUPPLIER_PAYMENT",
          referenceId: String(ledgerEntry._id),
          referenceNumber: vNo,
          partyType: "Supplier",
          partyId: sName,
          partyName: sName,
          totalAmount: payAmt,
          creditAmount: 0,
          debitAmount: payAmt,
          performedBy: "System Admin",
          notes: narration || `Payment settlement (${pMode}) to ${sName}`,
        });
      } catch (err) {
        console.warn("[LedgerService.recordTransaction Warning]", err);
      }

      // Allocate to pending purchase orders of this supplier (oldest first)
      const pendingPOs = await PurchaseOrder.find({
        supplier: sName,
        pendingAmount: { $gt: 0 },
      }).sort({ date: 1, createdAt: 1 });

      let remainingPay = payAmt;
      for (const po of pendingPOs) {
        if (remainingPay <= 0) break;
        const due = Number(po.pendingAmount) || 0;
        const allocated = Math.min(remainingPay, due);
        po.paidAmount = (Number(po.paidAmount) || 0) + allocated;
        po.pendingAmount = Math.max(0, due - allocated);
        po.paymentStatus = po.pendingAmount === 0 ? "PAID" : "PARTIAL";
        await po.save();
        remainingPay -= allocated;
      }

      const totals = await recalculateSupplierTotals(sName, sId);
      const updatedSupplier = await Supplier.findById(sId).lean();

      res.status(201).json({
        message: `Cash payment of ₹${payAmt.toLocaleString("en-IN")} recorded successfully`,
        supplier: updatedSupplier,
        ledgerEntry,
        totals,
      });
      return;
    } else if (type === "RECEIPT") {
      const recAmt = Number(amount) || 0;
      if (recAmt <= 0) {
        res.status(400).json({ error: "Valid cash receipt amount is required" });
        return;
      }

      const count = await LedgerEntry.countDocuments({ voucher: { $regex: `^REC-SUP-` } });
      const vNo = `REC-SUP-${dateStr}-${String(count + 1).padStart(4, "0")}`;

      const ledgerEntry = await LedgerEntry.create({
        voucher: vNo,
        vno: vNo,
        date: vDate,
        party: sName,
        partyId: sId,
        account: `${pMode} Account`,
        particulars: narration || `Cash receipt (${pMode}) from ${sName}`,
        debit: 0,
        credit: recAmt,
        balance: 0,
        balanceType: "Settled",
        voucherType: "Receipt",
        paymentMode: pMode === "BANK" ? "Bank" : pMode === "ONLINE" ? "UPI" : "Cash",
        referenceNo: referenceNo || "",
        metalType: "Cash",
        sourceType: "SUPPLIER_RECEIPT",
        sourceId: sId,
        notes: narration || "Supplier Cash Receipt",
        createdBy: "System Admin",
      });

      try {
        await LedgerService.recordTransaction({
          tenantId: "default-tenant",
          module: "SUPPLIER",
          subModule: "SETTLEMENT",
          transactionType: "RECEIPT",
          transactionDate: new Date(vDate),
          referenceType: "SUPPLIER_RECEIPT",
          referenceId: String(ledgerEntry._id),
          referenceNumber: vNo,
          partyType: "Supplier",
          partyId: sId,
          partyName: sName,
          totalAmount: recAmt,
          creditAmount: recAmt,
          debitAmount: 0,
          performedBy: "System Admin",
          notes: narration || `Cash receipt (${pMode}) from ${sName}`,
        });
      } catch (err) {
        console.warn("[LedgerService.recordTransaction Warning]", err);
      }

      const totals = await recalculateSupplierTotals(sName, sId);
      const updatedSupplier = await Supplier.findById(sId).lean();

      res.status(201).json({
        message: `Cash receipt of ₹${recAmt.toLocaleString("en-IN")} recorded successfully`,
        supplier: updatedSupplier,
        ledgerEntry,
        totals,
      });
      return;
    } else if (type === "ISSUE") {
      const goldWt = Number(fineGoldWeight) || 0;
      if (goldWt <= 0) {
        res.status(400).json({ error: "Valid fine gold weight is required" });
        return;
      }

      const count = await LedgerEntry.countDocuments({ voucher: { $regex: `^G-DIY-` } });
      const vNo = `G-DIY-${dateStr}-${String(count + 1).padStart(4, "0")}`;

      const ledgerEntry = await LedgerEntry.create({
        voucher: vNo,
        vno: vNo,
        date: vDate,
        party: sName,
        partyId: sId,
        account: "Fine Gold Account",
        particulars: narration || `Fine gold (${goldWt}g) issued to ${sName}`,
        debit: 0,
        credit: 0,
        metalType: "Gold",
        grossWeight: goldWt,
        fineWeight: goldWt,
        goldDebit: goldWt,
        goldCredit: 0,
        voucherType: "Gold Diya",
        sourceType: "SUPPLIER_GOLD_ISSUE",
        sourceId: sId,
        notes: narration || "Supplier Fine Gold Issue",
        createdBy: "System Admin",
      });

      try {
        await LedgerService.recordTransaction({
          tenantId: "default-tenant",
          module: "SUPPLIER",
          subModule: "GOLD_SETTLEMENT",
          transactionType: "ISSUE",
          transactionDate: new Date(vDate),
          referenceType: "SUPPLIER_GOLD_ISSUE",
          referenceId: String(ledgerEntry._id),
          referenceNumber: vNo,
          partyType: "Supplier",
          partyId: sId,
          partyName: sName,
          grossWeight: goldWt,
          fineWeight: goldWt,
          outWeight: goldWt,
          outFineWeight: goldWt,
          performedBy: "System Admin",
          notes: narration || `Fine gold (${goldWt}g) issued to ${sName}`,
        });
      } catch (err) {
        console.warn("[LedgerService.recordTransaction Warning]", err);
      }

      const totals = await recalculateSupplierTotals(sName, sId);
      const updatedSupplier = await Supplier.findById(sId).lean();

      res.status(201).json({
        message: `Fine gold of ${goldWt}g issued to supplier successfully`,
        supplier: updatedSupplier,
        ledgerEntry,
        totals,
      });
      return;
    } else if (type === "GOLD_RECEIPT" || type === "RECEIVE" || type === "GOLD_RECEIVE") {
      const goldWt = Number(fineGoldWeight) || 0;
      if (goldWt <= 0) {
        res.status(400).json({ error: "Valid fine gold weight is required" });
        return;
      }

      const count = await LedgerEntry.countDocuments({ voucher: { $regex: `^G-JAM-` } });
      const vNo = `G-JAM-${dateStr}-${String(count + 1).padStart(4, "0")}`;

      const ledgerEntry = await LedgerEntry.create({
        voucher: vNo,
        vno: vNo,
        date: vDate,
        party: sName,
        partyId: sId,
        account: "Fine Gold Account",
        particulars: narration || `Fine gold (${goldWt}g) received from ${sName}`,
        debit: 0,
        credit: 0,
        metalType: "Gold",
        grossWeight: goldWt,
        fineWeight: goldWt,
        goldDebit: 0,
        goldCredit: goldWt,
        voucherType: "Gold Jama",
        sourceType: "SUPPLIER_GOLD_RECEIPT",
        sourceId: sId,
        notes: narration || "Supplier Fine Gold Receipt",
        createdBy: "System Admin",
      });

      try {
        await LedgerService.recordTransaction({
          tenantId: "default-tenant",
          module: "SUPPLIER",
          subModule: "GOLD_SETTLEMENT",
          transactionType: "RECEIVE",
          transactionDate: new Date(vDate),
          referenceType: "SUPPLIER_GOLD_RECEIPT",
          referenceId: String(ledgerEntry._id),
          referenceNumber: vNo,
          partyType: "Supplier",
          partyId: sId,
          partyName: sName,
          grossWeight: goldWt,
          fineWeight: goldWt,
          inWeight: goldWt,
          inFineWeight: goldWt,
          performedBy: "System Admin",
          notes: narration || `Fine gold (${goldWt}g) received from ${sName}`,
        });
      } catch (err) {
        console.warn("[LedgerService.recordTransaction Warning]", err);
      }

      const totals = await recalculateSupplierTotals(sName, sId);
      const updatedSupplier = await Supplier.findById(sId).lean();

      res.status(201).json({
        message: `Fine gold of ${goldWt}g received from supplier successfully`,
        supplier: updatedSupplier,
        ledgerEntry,
        totals,
      });
      return;
    } else if (type === "BHAV_KAAT") {
      const fine = Math.round(Number(fineGoldWeight || req.body.fineWeight || req.body.weight || 0) * 1000) / 1000;
      const rate = Number(req.body.ratePerGram || req.body.rate || req.body.goldRate || 0);
      const metal = req.body.metalType || "Gold";

      if (fine <= 0 || rate <= 0) {
        res.status(400).json({ error: "Valid fine weight (> 0) and rate per gram (> 0) are required for Bhav Kaat" });
        return;
      }

      const valuationAmount = Math.round(fine * rate * 100) / 100;
      const count = await LedgerEntry.countDocuments({ voucher: { $regex: `^B-KAT-SUP-` } });
      const vNo = `B-KAT-SUP-${dateStr}-${String(count + 1).padStart(4, "0")}`;

      const currentGold = Number(supplier.fineGoldBalance || 0);
      const isDenaToCashDena = req.body.rateCutType === "GOLD_DENA_TO_CASH_DENA" || 
                              (!req.body.rateCutType && currentGold <= 0);

      let goldDr = 0;
      let goldCr = 0;
      let cashDr = 0;
      let cashCr = 0;

      if (isDenaToCashDena) {
        // We owed gold to supplier. Rate cut means we convert gold payable to cash payable:
        // Gold Dr (clears gold credit) and Cash Cr (creates cash payable)
        goldDr = fine;
        cashCr = valuationAmount;
      } else {
        // Supplier owed gold to us. Rate cut means we convert gold receivable to cash receivable:
        // Gold Cr (clears gold debit) and Cash Dr (creates cash receivable)
        goldCr = fine;
        cashDr = valuationAmount;
      }

      const particularText = narration || `Bhav Kaat (${metal} Rate Cut) - Converted ${fine}g Fine ${metal} @ ₹${rate.toLocaleString("en-IN")}/g = ₹${valuationAmount.toLocaleString("en-IN")} ${isDenaToCashDena ? "Cash Cr (Payable)" : "Cash Dr (Receivable)"}`;

      const ledgerEntry = await LedgerEntry.create({
        voucher: vNo,
        vno: vNo,
        date: vDate,
        party: sName,
        partyId: sId,
        account: `${metal} & Cash Settlement`,
        particulars: particularText,
        debit: cashDr,
        credit: cashCr,
        balance: 0,
        balanceType: "Settled",
        voucherType: "Bhaav Kaat",
        metalType: metal,
        fineWeight: fine,
        ratePerGram: rate,
        goldDebit: metal === "Gold" ? goldDr : 0,
        goldCredit: metal === "Gold" ? goldCr : 0,
        silverDebit: metal === "Silver" ? goldDr : 0,
        silverCredit: metal === "Silver" ? goldCr : 0,
        sourceType: "BHAV_KAAT",
        sourceId: sId,
        notes: narration || "Supplier Bhav Kaat Rate Cut",
        createdBy: "Wholesale Manager",
      });

      try {
        await LedgerService.recordTransaction({
          tenantId: "default-tenant",
          module: "SUPPLIER",
          subModule: "SETTLEMENT",
          transactionType: "BHAV_KAAT",
          transactionDate: new Date(vDate),
          referenceType: "SUPPLIER_BHAV_KAAT",
          referenceId: String(ledgerEntry._id),
          referenceNumber: vNo,
          partyType: "Supplier",
          partyId: sName,
          partyName: sName,
          totalAmount: valuationAmount,
          creditAmount: cashCr,
          debitAmount: cashDr,
          performedBy: "Wholesale Manager",
          notes: particularText,
        });
      } catch (err) {
        console.warn("[LedgerService.recordTransaction Warning]", err);
      }

      const totals = await recalculateSupplierTotals(sName, sId);
      const updatedSupplier = await Supplier.findById(sId).lean();

      res.status(201).json({
        message: `Bhav Kaat voucher recorded for ${fine}g @ ₹${rate.toLocaleString("en-IN")}/g (Total: ₹${valuationAmount.toLocaleString("en-IN")})`,
        supplier: updatedSupplier,
        ledgerEntry,
        totals,
      });
      return;
    } else {
      res.status(400).json({ error: "Invalid settlement type" });
      return;
    }
  } catch (error: any) {
    console.error("[recordSupplierSettlement Error]", error);
    res.status(500).json({ error: error.message });
  }
};


