import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { SequenceService } from "../services/SequenceService";
import { LedgerService } from "../services/LedgerService";
import { InventoryService } from "../services/InventoryService";
import CustomerLedgerPostingService from "../services/CustomerLedgerPostingService";
import { recalculateCustomerTotals } from "./customerController";
import { recalculateSupplierTotals } from "./supplierController";
import {
  isUuid,
  toDec,
  decNum,
  roundCash,
  roundMetal,
  roundPurity,
  addDec,
  subDec,
  mulDec,
  divDec,
  maxDec,
  minDec,
  calcFineWeight,
  parseSafeDate,
  formatIsoDate,
} from "../utils/decimal";
import { serializeLedgerEntry, serializeCustomer, serializeAuditLog } from "../utils/serializer";

const getEntryEpoch = (entry: any): number => {
  if (entry.createdAt) {
    const t = new Date(entry.createdAt).getTime();
    if (!isNaN(t) && t > 0) return t;
  }
  if (entry.date) {
    const t = parseSafeDate(entry.date).date.getTime();
    if (!isNaN(t)) return t;
  }
  return 0;
};

async function findCustomerDoc(tenantId: string, partyName?: string, partyId?: string, tx: DbClient = prisma) {
  if (partyId && isUuid(partyId)) {
    const c = await tx.customer.findFirst({ where: { id: partyId, tenantId } });
    if (c) return c;
  }
  if (partyName && partyName.trim()) {
    return tx.customer.findFirst({
      where: {
        tenantId,
        OR: [
          { name: { equals: partyName.trim(), mode: "insensitive" } },
          { code: { equals: partyName.trim(), mode: "insensitive" } },
        ],
      },
    });
  }
  return null;
}

export const getLedgerEntries = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { party, partyId, voucherType, startDate, endDate, includeCancelled } = req.query;

    const where: Prisma.LedgerEntryWhereInput = { tenantId };
    if (includeCancelled !== "true") {
      where.isCancelled = false;
    }
    if (partyId && isUuid(String(partyId))) {
      where.OR = [
        { customerId: String(partyId) },
        { supplierId: String(partyId) },
        { karigarId: String(partyId) },
        { partyId: String(partyId) },
        ...(party ? [{ party: { equals: String(party), mode: "insensitive" as const } }] : []),
      ];
    } else if (party) {
      const p = String(party).trim();
      where.OR = [
        { party: { equals: p, mode: "insensitive" } },
        { account: { equals: p, mode: "insensitive" } },
      ];
    }
    if (voucherType && voucherType !== "all") {
      where.voucherType = String(voucherType);
    }
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = parseSafeDate(String(startDate)).date;
      if (endDate) where.date.lte = parseSafeDate(String(endDate)).date;
    }

    const entries = await prisma.ledgerEntry.findMany({
      where,
      include: { invoiceAllocations: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });

    const sorted = entries.map(serializeLedgerEntry).sort((a: any, b: any) => getEntryEpoch(b) - getEntryEpoch(a));
    res.json(sorted);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getCustomerKhata = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const partyName = String(req.params.partyName || req.query.partyName || "").trim();
    const partyId = req.query.partyId ? String(req.query.partyId) : undefined;

    if (!partyName && !partyId) {
      res.status(400).json({ error: "Party name or partyId is required" });
      return;
    }

    const orConditions: Prisma.LedgerEntryWhereInput[] = [];
    if (partyId && isUuid(partyId)) {
      orConditions.push({ customerId: partyId }, { partyId });
    }
    if (partyName) {
      orConditions.push(
        { party: { equals: partyName, mode: "insensitive" } },
        { account: { equals: partyName, mode: "insensitive" } }
      );
    }

    const entries = await prisma.ledgerEntry.findMany({
      where: { tenantId, isCancelled: false, OR: orConditions },
      include: { invoiceAllocations: true },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    });

    entries.sort((a, b) => getEntryEpoch(a) - getEntryEpoch(b));

    let runningVal = toDec(0);
    let runningGoldVal = toDec(0);
    let runningSilverVal = toDec(0);

    const khataEntries = entries.map((e) => {
      if (!e.isCancelled) {
        runningVal = roundCash(addDec(runningVal, subDec(e.debit, e.credit)));
        runningGoldVal = roundMetal(addDec(runningGoldVal, subDec(e.goldDebit, e.goldCredit)));
        runningSilverVal = roundMetal(addDec(runningSilverVal, subDec(e.silverDebit, e.silverCredit)));
      }
      const balType = runningVal.gt(0) ? "Lena Hai" : runningVal.lt(0) ? "Dena Hai" : "Settled";
      const goldBalType = runningGoldVal.gt(0) ? "Gold Lena" : runningGoldVal.lt(0) ? "Gold Dena" : "Gold Settled";
      const silverBalType = runningSilverVal.gt(0) ? "Silver Lena" : runningSilverVal.lt(0) ? "Silver Dena" : "Silver Settled";

      return {
        ...serializeLedgerEntry(e),
        runningBalance: decNum(runningVal.abs()),
        balanceType: balType,
        runningGoldBalance: decNum(runningGoldVal.abs()),
        goldBalanceType: goldBalType,
        runningSilverBalance: decNum(runningSilverVal.abs()),
        silverBalanceType: silverBalType,
      };
    });

    res.json({
      partyName,
      netOutstanding: decNum(runningVal),
      balanceType: runningVal.gt(0) ? "Lena Hai" : runningVal.lt(0) ? "Dena Hai" : "Settled",
      netGoldBalance: decNum(runningGoldVal),
      goldBalanceType: runningGoldVal.gt(0) ? "Gold Lena" : runningGoldVal.lt(0) ? "Gold Dena" : "Gold Settled",
      netSilverBalance: decNum(runningSilverVal),
      silverBalanceType: runningSilverVal.gt(0) ? "Silver Lena" : runningSilverVal.lt(0) ? "Silver Dena" : "Silver Settled",
      totalEntries: khataEntries.length,
      entries: khataEntries.reverse(),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createJamaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, amount, date, paymentMode, referenceNo, notes, allocatedInvoiceIds, createdBy } = req.body;

    if (!partyName || !amount || Number(amount) <= 0) {
      res.status(400).json({ error: "Party name and valid payment amount are required" });
      return;
    }

    const voucher = await CustomerLedgerPostingService.postCashReceipt({
      tenantId,
      partyName,
      partyId,
      amount: Number(amount),
      date,
      paymentMode: paymentMode || "Cash",
      referenceNo,
      notes,
      allocatedInvoiceIds,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    const cust = await findCustomerDoc(tenantId, partyName, partyId);
    const newOutstanding = cust ? decNum(cust.outstanding) : 0;
    const balanceType = newOutstanding > 0 ? "Lena Hai" : newOutstanding < 0 ? "Dena Hai" : "Settled";

    res.status(201).json({
      message: "Jama Receipt Voucher created successfully",
      voucher,
      newOutstanding,
      balanceType,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createDiyaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, amount, date, paymentMode, referenceNo, notes, createdBy } = req.body;

    if (!partyName || !amount || Number(amount) <= 0) {
      res.status(400).json({ error: "Party name and valid payment amount are required" });
      return;
    }

    const voucher = await CustomerLedgerPostingService.postCashPayout({
      tenantId,
      partyName,
      partyId,
      amount: Number(amount),
      date,
      paymentMode: paymentMode || "Cash",
      referenceNo,
      notes,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    const cust = await findCustomerDoc(tenantId, partyName, partyId);
    const newOutstanding = cust ? decNum(cust.outstanding) : 0;
    const balanceType = newOutstanding > 0 ? "Lena Hai" : newOutstanding < 0 ? "Dena Hai" : "Settled";

    res.status(201).json({
      message: "Diya Payment Voucher created successfully",
      voucher,
      newOutstanding,
      balanceType,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createGoldJamaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, grossWeight, lessWeight, purity, touch, netWeight, fineWeight, ratePerGram, date, notes, allocatedInvoiceIds, createdBy } = req.body;

    if (!partyName || (!grossWeight && !fineWeight)) {
      res.status(400).json({ error: "Party name and valid gross weight in grams are required" });
      return;
    }

    const voucher = await CustomerLedgerPostingService.postGoldReceipt({
      tenantId,
      partyName,
      partyId,
      metalType: "Gold",
      grossWeight: Number(grossWeight) || 0,
      lessWeight: Number(lessWeight) || 0,
      purity: purity !== undefined ? Number(purity) : touch !== undefined ? Number(touch) : 100,
      netWeight: netWeight !== undefined ? Number(netWeight) : undefined,
      fineWeight: fineWeight !== undefined ? Number(fineWeight) : undefined,
      ratePerGram: ratePerGram !== undefined ? Number(ratePerGram) : undefined,
      date,
      notes,
      allocatedInvoiceIds,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    res.status(201).json({
      message: `Fine Gold Jama of ${voucher.fineWeight}g recorded successfully`,
      voucher,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createGoldDiyaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, grossWeight, lessWeight, purity, touch, netWeight, fineWeight, ratePerGram, date, notes, createdBy } = req.body;

    if (!partyName || (!grossWeight && !fineWeight)) {
      res.status(400).json({ error: "Party name and valid gross weight in grams are required" });
      return;
    }

    const voucher = await CustomerLedgerPostingService.postGoldIssue({
      tenantId,
      partyName,
      partyId,
      metalType: "Gold",
      grossWeight: Number(grossWeight) || 0,
      lessWeight: Number(lessWeight) || 0,
      purity: purity !== undefined ? Number(purity) : touch !== undefined ? Number(touch) : 100,
      netWeight: netWeight !== undefined ? Number(netWeight) : undefined,
      fineWeight: fineWeight !== undefined ? Number(fineWeight) : undefined,
      ratePerGram: ratePerGram !== undefined ? Number(ratePerGram) : undefined,
      date,
      notes,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    res.status(201).json({
      message: `Fine Gold Diya of ${voucher.fineWeight}g recorded successfully`,
      voucher,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createBhaavKaatVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, metalType, fineWeight, grossWeight, touch, ratePerGram, conversionType, date, notes, createdBy } = req.body;

    if (!partyName || !fineWeight || !ratePerGram) {
      res.status(400).json({ error: "Party name, fine weight and rate per gram are required" });
      return;
    }

    const result = await CustomerLedgerPostingService.postBhavKaat({
      tenantId,
      partyName,
      partyId,
      metalType: metalType === "Silver" ? "Silver" : "Gold",
      fineWeight: Number(fineWeight) || 0,
      grossWeight: grossWeight ? Number(grossWeight) : undefined,
      touch: touch ? Number(touch) : undefined,
      ratePerGram: Number(ratePerGram) || 0,
      conversionType: conversionType || "MetalToCash",
      date,
      notes,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    res.status(201).json({
      message: `Bhav Kaat voucher recorded for ${result.fineWeight}g @ ₹${result.ratePerGram}/g (Total ₹${result.credit || result.debit})`,
      voucher: result,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createSilverJamaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, grossWeight, purity, touch, netWeight, fineWeight, date, notes, createdBy } = req.body;

    if (!partyName || (!grossWeight && !fineWeight)) {
      res.status(400).json({ error: "Party name and valid gross weight in grams are required" });
      return;
    }

    const result = await CustomerLedgerPostingService.postSilverReceipt({
      tenantId,
      partyName,
      partyId,
      metalType: "Silver",
      grossWeight: Number(grossWeight) || 0,
      purity: purity !== undefined ? Number(purity) : undefined,
      touch: touch !== undefined ? Number(touch) : undefined,
      netWeight: netWeight !== undefined ? Number(netWeight) : undefined,
      fineWeight: fineWeight !== undefined ? Number(fineWeight) : undefined,
      date,
      notes,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    res.status(201).json({
      message: `Fine Silver Jama of ${result.silverCredit}g recorded successfully`,
      voucher: result,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createSilverDiyaVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, grossWeight, purity, touch, netWeight, fineWeight, date, notes, createdBy } = req.body;

    if (!partyName || (!grossWeight && !fineWeight)) {
      res.status(400).json({ error: "Party name and valid gross weight in grams are required" });
      return;
    }

    const result = await CustomerLedgerPostingService.postSilverIssue({
      tenantId,
      partyName,
      partyId,
      metalType: "Silver",
      grossWeight: Number(grossWeight) || 0,
      purity: purity !== undefined ? Number(purity) : undefined,
      touch: touch !== undefined ? Number(touch) : undefined,
      netWeight: netWeight !== undefined ? Number(netWeight) : undefined,
      fineWeight: fineWeight !== undefined ? Number(fineWeight) : undefined,
      date,
      notes,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    res.status(201).json({
      message: `Fine Silver Diya of ${result.silverDebit}g recorded successfully`,
      voucher: result,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createMixedSettlementVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      partyName,
      partyId,
      date,
      notes,
      cashAmount,
      paymentMode,
      referenceNo,
      goldGrossWeight,
      goldPurity,
      goldFineWeight,
      goldRate,
      silverGrossWeight,
      silverPurity,
      silverFineWeight,
      silverRate,
      allocatedInvoiceIds,
      createdBy,
    } = req.body;

    if (!partyName) {
      res.status(400).json({ error: "Party name is required" });
      return;
    }

    const result = await CustomerLedgerPostingService.postMixedSettlement({
      tenantId,
      partyName,
      partyId,
      date,
      notes,
      cash:
        Number(cashAmount) > 0
          ? {
              amount: Number(cashAmount),
              paymentMode: paymentMode || "Cash",
              referenceNo: referenceNo || "",
            }
          : undefined,
      gold:
        Number(goldFineWeight) > 0 || Number(goldGrossWeight) > 0
          ? {
              grossWeight: Number(goldGrossWeight) || 0,
              purity: Number(goldPurity) || 100,
              fineGold:
                Number(goldFineWeight) > 0
                  ? Number(goldFineWeight)
                  : decNum(calcFineWeight(goldGrossWeight || 0, goldPurity || 100, 0)),
              valuationRate: Number(goldRate) || 0,
            }
          : undefined,
      silver:
        Number(silverFineWeight) > 0 || Number(silverGrossWeight) > 0
          ? {
              grossWeight: Number(silverGrossWeight) || 0,
              purity: Number(silverPurity) || 100,
              fineSilver:
                Number(silverFineWeight) > 0
                  ? Number(silverFineWeight)
                  : decNum(calcFineWeight(silverGrossWeight || 0, silverPurity || 100, 0)),
              valuationRate: Number(silverRate) || 0,
            }
          : undefined,
      allocatedInvoiceIds,
      createdBy: createdBy || req.user?.name || "System Admin",
    });

    res.status(201).json({
      message: "Mixed Settlement recorded successfully",
      settlementId: result.settlementId,
      voucher: result,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const reverseLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id || "");
    const { reason, reversedBy } = req.body;

    if (!id) {
      res.status(400).json({ error: "Transaction ID is required" });
      return;
    }

    const result = await CustomerLedgerPostingService.reverseTransaction(
      id,
      reason || "Cancelled and reversed by user",
      reversedBy || req.user?.name || "System Admin",
      tenantId
    );

    res.json({
      message: "Transaction reversed successfully with auditable opposite entry",
      originalEntry: result.originalEntry,
      reversalEntry: result.reversalEntry,
      balances: result.balances,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const reconcileCustomerController = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const customerId = String(req.params.customerId || "");
    if (!customerId) {
      res.status(400).json({ error: "Customer ID is required" });
      return;
    }

    const result = await CustomerLedgerPostingService.reconcileCustomer(customerId, tenantId);
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createPaymentSettlementVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      partyName,
      partyId,
      mode,
      settlementType,
      amount,
      paymentMode,
      ratePerGram,
      grossWeight,
      purity,
      fineWeight,
      metalType,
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

    const { date: txDate } = parseSafeDate(date);
    const userCreatedBy = String(createdBy || req.user?.name || "Wholesale Manager");
    const selectedMetal = String(metalType || "Gold");

    const result = await prisma.$transaction(
      async (tx) => {
        const customerDoc = await findCustomerDoc(tenantId, partyName, partyId, tx);

        let vNo = "";
        let cashCredit = toDec(0);
        let goldCredit = toDec(0);
        let particulars = "";
        let voucherType = "Jama";

        if (mode === "AMOUNT") {
          const payAmt = roundCash(amount || 0);
          if (payAmt.lte(0)) throw new Error("Valid payment amount is required");
          cashCredit = payAmt;

          if (settlementType === "AMOUNT_AND_GOLD") {
            const rate = roundCash(ratePerGram || 0);
            if (rate.lte(0)) throw new Error("Gold rate per gram is required for Bhaav Kaat settlement");
            const calculatedFine = Number(fineWeight) > 0 ? roundMetal(fineWeight) : roundMetal(divDec(payAmt, rate));
            goldCredit = calculatedFine;
            vNo = await SequenceService.nextVoucherNumber(tenantId, "JAM-BKT", tx);
            voucherType = "Jama (Bhaav Kaat)";
            particulars = `Jama Payment of ₹${decNum(payAmt).toLocaleString("en-IN")} via ${paymentMode || "Cash"} with Bhaav Kaat @ ₹${decNum(rate)}/g (Deducted ${decNum(calculatedFine)}g Fine Gold) ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
          } else {
            vNo = await SequenceService.nextVoucherNumber(tenantId, "JAM", tx);
            voucherType = "Jama";
            particulars = `Jama Payment of ₹${decNum(payAmt).toLocaleString("en-IN")} via ${paymentMode || "Cash"} (Cash Only Settlement) ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
          }
        } else if (mode === "METAL") {
          const gross = roundMetal(grossWeight || 0);
          const pur = roundPurity(purity || 100);
          const fine = Number(fineWeight) > 0 ? roundMetal(fineWeight) : calcFineWeight(gross, pur, 0);
          if (fine.lte(0)) throw new Error("Valid metal gross weight or fine weight is required");
          goldCredit = fine;

          if (settlementType === "METAL_AND_CASH") {
            const rate = roundCash(ratePerGram || 0);
            if (rate.lte(0)) throw new Error("Rate per gram is required to calculate cash value");
            const cashVal = roundCash(mulDec(fine, rate));
            cashCredit = cashVal;
            vNo = await SequenceService.nextVoucherNumber(tenantId, "G-JAM-RT", tx);
            voucherType = "Gold Jama (Rate Fix)";
            particulars = `${selectedMetal} Jama - Received ${decNum(fine)}g Fine ${selectedMetal} (${decNum(gross)}g @ ${decNum(pur)}%) & Credited ₹${decNum(cashVal).toLocaleString("en-IN")} Cash @ ₹${decNum(rate)}/g ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
          } else {
            vNo = await SequenceService.nextVoucherNumber(tenantId, "G-JAM", tx);
            voucherType = "Gold Jama";
            particulars = `${selectedMetal} Jama - Received ${decNum(fine)}g Fine ${selectedMetal} (${decNum(gross)}g @ ${decNum(pur)}%) (Pure Metal Khata Settlement) ${referenceNo ? `- Ref: ${referenceNo}` : ""} ${notes ? `(${notes})` : ""}`.trim();
          }
        } else {
          throw new Error("Invalid settlement mode. Must be AMOUNT or METAL");
        }

        const currentCashBal = customerDoc ? toDec(customerDoc.outstanding) : toDec(0);
        const newCashBal = roundCash(subDec(currentCashBal, cashCredit));
        const cashBalType = newCashBal.gt(0) ? "Lena Hai" : newCashBal.lt(0) ? "Dena Hai" : "Settled";

        const currentGoldBal = customerDoc ? toDec(customerDoc.goldBalance) : toDec(0);
        const newGoldBal = roundMetal(subDec(currentGoldBal, goldCredit));
        const goldBalType = newGoldBal.gt(0) ? "Gold Lena" : newGoldBal.lt(0) ? "Gold Dena" : "Gold Settled";

        const isSilver = selectedMetal.toLowerCase().includes("silv");

        const savedEntry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "CUSTOMER",
            customerId: customerDoc ? customerDoc.id : null,
            partyId: customerDoc ? customerDoc.id : partyId || "",
            party: customerDoc ? customerDoc.name : partyName,
            account: customerDoc ? customerDoc.name : partyName,
            particulars,
            debit: toDec(0),
            credit: cashCredit,
            balance: newCashBal.abs(),
            balanceType: cashBalType,
            metalType: selectedMetal,
            grossWeight: roundMetal(grossWeight || 0),
            purity: roundPurity(purity || 100),
            fineWeight: goldCredit,
            ratePerGram: roundCash(ratePerGram || 0),
            goldDebit: toDec(0),
            goldCredit: isSilver ? toDec(0) : goldCredit,
            silverDebit: toDec(0),
            silverCredit: isSilver ? goldCredit : toDec(0),
            goldBalance: newGoldBal.abs(),
            goldBalanceType: goldBalType,
            voucherType,
            paymentMode: mode === "AMOUNT" ? String(paymentMode || "Cash") : "Other",
            referenceNo: String(referenceNo || ""),
            notes: String(notes || ""),
            createdBy: userCreatedBy,
            auditTrail: [
              {
                action: `Payment Settlement Voucher Created (${mode} / ${settlementType})`,
                performedBy: userCreatedBy,
                timestamp: new Date().toISOString(),
                details: `Settled Cash: ₹${decNum(cashCredit)}, Gold: ${decNum(goldCredit)}g for ${partyName}`,
              },
            ],
          },
        });

        const allocIds = Array.isArray(allocatedInvoiceIds) ? allocatedInvoiceIds.filter(isUuid) : [];
        if (allocIds.length > 0) {
          await tx.ledgerInvoiceAllocation.createMany({
            data: allocIds.map((invoiceId) => ({
              ledgerEntryId: savedEntry.id,
              invoiceId,
              allocatedAmount: toDec(0),
              allocatedGoldFine: toDec(0),
            })),
            skipDuplicates: true,
          });
        }

        if (cashCredit.gt(0) && allocIds.length > 0) {
          let remainingCredit = cashCredit;
          for (const invId of allocIds) {
            if (remainingCredit.lte(0)) break;
            const inv = await tx.invoice.findFirst({ where: { id: invId, tenantId } });
            if (inv) {
              const due = toDec(inv.balanceDue).gt(0) ? toDec(inv.balanceDue) : toDec(inv.total);
              const payTowards = minDec(remainingCredit, due);
              const newDue = maxDec(0, roundCash(subDec(due, payTowards)));
              await tx.invoice.update({
                where: { id: inv.id },
                data: { balanceDue: newDue, status: newDue.eq(0) ? "Paid" : "Partial" },
              });
              remainingCredit = subDec(remainingCredit, payTowards);
            }
          }
        }

        let updatedCustomerTotals = null;
        if (customerDoc) {
          updatedCustomerTotals = await recalculateCustomerTotals(customerDoc.name, customerDoc.id, tenantId, tx);
        }

        const full = await tx.ledgerEntry.findUnique({
          where: { id: savedEntry.id },
          include: { invoiceAllocations: true },
        });

        return {
          message: "Payment Settlement voucher created successfully",
          voucher: serializeLedgerEntry(full),
          newOutstanding: updatedCustomerTotals?.outstanding ?? decNum(newCashBal),
          newGoldBalance: updatedCustomerTotals?.goldBalance ?? decNum(newGoldBal),
          cashBalType,
          goldBalType,
        };
      },
      { timeout: 15000, maxWait: 5000 }
    );

    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createGiveGoldItemVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { partyName, partyId, inventoryLotId, itemDetails, accountingMode, date, notes, createdBy } = req.body;

    if (!partyName || !itemDetails) {
      res.status(400).json({ error: "Party name and item details are required" });
      return;
    }

    const item = itemDetails || {};
    const gross = roundMetal(item.grossWeight || 0);
    const stone = roundMetal(item.stoneWeight || item.lessWeight || 0);
    const net = toDec(item.netWeight).gt(0) ? roundMetal(item.netWeight) : maxDec(0, subDec(gross, stone));
    const tunch = roundPurity(item.tunch || item.purityPercent || 91.6);
    const wstg = roundPurity(item.wstg || 0);
    const fineWt = toDec(item.goldFineWeight).gt(0) ? roundMetal(item.goldFineWeight) : calcFineWeight(net, tunch, wstg);
    const rate = roundCash(item.ratePerGram || 0);
    const metalVal = roundCash(mulDec(fineWt, rate));

    let makingVal = toDec(0);
    const mkCharge = roundCash(item.makingCharge || item.labourRate || 0);
    const mkType = String(item.makingChargeType || "Per Gram");
    if (mkType === "Per Gram") makingVal = roundCash(mulDec(net, mkCharge));
    else if (mkType === "Per Piece" || mkType === "Flat") makingVal = mkCharge;
    else if (mkType === "Percentage") makingVal = roundCash(divDec(mulDec(metalVal, mkCharge), 100));

    const otherVal = roundCash(item.otherCharges || 0);
    const totalItemAmt = toDec(item.totalAmount).gt(0)
      ? roundCash(item.totalAmount)
      : roundCash(addDec(addDec(metalVal, makingVal), otherVal));

    const { date: txDate } = parseSafeDate(date);
    const mode = String(accountingMode || "Cash");
    const actor = String(createdBy || req.user?.name || "Wholesale Manager");

    const saved = await prisma.$transaction(
      async (tx) => {
        const vNo = await SequenceService.nextVoucherNumber(tenantId, "G-ITM", tx);
        const customerDoc = await findCustomerDoc(tenantId, partyName, partyId, tx);

        let inventoryDeducted = false;
        const lotRef = inventoryLotId || item.lotId || item.lot || item.barcode;
        if (lotRef) {
          const invLot = isUuid(lotRef)
            ? await tx.inventoryLot.findFirst({ where: { id: lotRef, tenantId } })
            : await tx.inventoryLot.findFirst({
                where: { tenantId, OR: [{ lot: lotRef }, { barcode: lotRef }, { sku: lotRef }] },
              });
          if (invLot) {
            await InventoryService.recordMovement(
              {
                tenantId,
                productId: invLot.id,
                movementType: "SALE",
                referenceType: "GIVE_GOLD_ITEM",
                referenceId: vNo,
                quantity: 1,
                grossWeight: decNum(gross),
                netWeight: decNum(net),
                rate: decNum(rate),
                totalValue: decNum(totalItemAmt),
                userName: actor,
                remarks: `Issued to ${partyName} via Voucher #${vNo}`,
                allowNegativeStock: true,
              },
              tx
            );
            inventoryDeducted = true;
          }
        }

        let cashDebit = toDec(0);
        let goldDr = toDec(0);
        if (mode === "Cash") cashDebit = totalItemAmt;
        else if (mode === "Gold") {
          goldDr = fineWt;
          cashDebit = addDec(makingVal, otherVal);
        } else if (mode === "Both") {
          goldDr = fineWt;
          cashDebit = totalItemAmt;
        }

        const detailedItemData = {
          ...item,
          grossWeight: decNum(gross),
          stoneWeight: decNum(stone),
          netWeight: decNum(net),
          tunch: decNum(tunch),
          wstg: decNum(wstg),
          goldFineWeight: decNum(fineWt),
          ratePerGram: decNum(rate),
          metalValue: decNum(metalVal),
          makingAmount: decNum(makingVal),
          totalAmount: decNum(totalItemAmt),
          inventoryDeducted,
        };

        const entry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "CUSTOMER",
            customerId: customerDoc ? customerDoc.id : null,
            partyId: customerDoc ? customerDoc.id : partyId || "",
            party: customerDoc ? customerDoc.name : partyName,
            account: customerDoc ? customerDoc.name : partyName,
            particulars: `Given Gold Item: ${item.itemName || "Jewellery Item"} [Tag #${item.barcode || item.lot || "CUSTOM"}] — Gross: ${decNum(gross)}g, Net: ${decNum(net)}g (${item.purity || `${decNum(tunch)}%`}), Fine: ${decNum(fineWt)}g`,
            debit: cashDebit,
            credit: toDec(0),
            metalType: "Gold",
            grossWeight: gross,
            purity: tunch,
            fineWeight: fineWt,
            ratePerGram: rate,
            goldDebit: goldDr,
            goldCredit: toDec(0),
            voucherType: "Give Gold Item",
            sourceType: "GIVE_GOLD_ITEM",
            sourceId: String(lotRef || vNo),
            itemDetails: detailedItemData,
            notes: notes || `Item Barcode: ${item.barcode || "N/A"}. ${inventoryDeducted ? "Stock deducted from Inventory." : ""}`,
            createdBy: actor,
            auditTrail: [
              {
                action: "Give Gold Item Voucher Created",
                performedBy: actor,
                timestamp: new Date().toISOString(),
                details: `Issued ${item.itemName || "Gold Item"} (Gross: ${decNum(gross)}g, Net: ${decNum(net)}g, Fine: ${decNum(fineWt)}g, Total ₹${decNum(totalItemAmt)}) to ${partyName}`,
              },
            ],
          },
        });

        if (customerDoc) {
          await recalculateCustomerTotals(customerDoc.name, customerDoc.id, tenantId, tx);
        }

        return entry;
      },
      { timeout: 15000, maxWait: 5000 }
    );

    res.status(201).json({
      message: `Gold Item "${item.itemName || "Item"}" issued to ${partyName} successfully!`,
      voucher: serializeLedgerEntry(saved),
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createTransactionVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      partyName,
      partyId,
      voucherType,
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

    const vType = String(voucherType || "Manual Adjustment");
    let dr = roundCash(debit || 0);
    let cr = roundCash(credit || 0);
    if (dr.eq(0) && cr.eq(0) && amount) {
      const amt = roundCash(amount);
      if (["Credit Sale", "Sales Return", "Advance Paid", "Debit Note", "Diya"].includes(vType)) {
        dr = vType === "Sales Return" ? toDec(0) : amt;
        cr = vType === "Sales Return" ? amt : toDec(0);
      } else {
        cr = amt;
        dr = toDec(0);
      }
    }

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
    const { date: txDate } = parseSafeDate(date);
    const actor = String(createdBy || req.user?.name || "System Admin");

    const saved = await prisma.$transaction(async (tx) => {
      const vNo = await SequenceService.nextVoucherNumber(tenantId, prefix, tx);
      const customerDoc = await findCustomerDoc(tenantId, partyName, partyId, tx);

      const entry = await tx.ledgerEntry.create({
        data: {
          tenantId,
          voucher: vNo,
          vno: vNo,
          date: txDate,
          partyType: "CUSTOMER",
          customerId: customerDoc ? customerDoc.id : null,
          partyId: customerDoc ? customerDoc.id : partyId || "",
          party: customerDoc ? customerDoc.name : partyName,
          account: customerDoc ? customerDoc.name : partyName,
          particulars: particulars || `${vType} - ${linkedInvoiceNo ? `Invoice #${linkedInvoiceNo}` : ""}`,
          debit: dr,
          credit: cr,
          voucherType: vType,
          linkedInvoiceId: linkedInvoiceId && isUuid(linkedInvoiceId) ? linkedInvoiceId : null,
          linkedInvoiceNo: String(linkedInvoiceNo || ""),
          notes: String(notes || ""),
          createdBy: actor,
          auditTrail: [
            {
              action: `${vType} Voucher Created`,
              performedBy: actor,
              timestamp: new Date().toISOString(),
              details: `Recorded ${vType} (Debit: ₹${decNum(dr)}, Credit: ₹${decNum(cr)})`,
            },
          ],
        },
      });

      if (customerDoc) {
        await recalculateCustomerTotals(customerDoc.name, customerDoc.id, tenantId, tx);
      }

      return entry;
    });

    res.status(201).json(serializeLedgerEntry(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const cancelLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id || "");
    const { cancelledBy, reason } = req.body;

    if (!isUuid(id)) {
      res.status(400).json({ error: "Invalid transaction UUID" });
      return;
    }

    const result = await CustomerLedgerPostingService.reverseTransaction(
      id,
      reason || "Cancelled by user",
      cancelledBy || req.user?.name || "System Admin",
      tenantId
    );

    res.json({
      message: "Voucher cancelled cleanly with non-destructive reversal & balance restored",
      entry: result.originalEntry,
      reversalEntry: result.reversalEntry,
      balances: result.balances,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const getCustomerStatement = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const partyName = String(req.params.partyName || req.query.partyName || "").trim();
    const partyId = req.query.partyId ? String(req.query.partyId).trim() : "";
    const { startDate, endDate } = req.query;

    if (!partyName && !partyId) {
      res.status(400).json({ error: "Party name or partyId is required" });
      return;
    }

    const sDateStr = startDate ? String(startDate) : "2000-01-01";
    const eDateStr = endDate ? String(endDate) : formatIsoDate(new Date());
    const sDate = parseSafeDate(sDateStr).date;
    const eDate = parseSafeDate(eDateStr).date;

    const orConditions: Prisma.LedgerEntryWhereInput[] = [];
    if (partyId && isUuid(partyId)) {
      orConditions.push({ customerId: partyId }, { supplierId: partyId }, { karigarId: partyId }, { partyId });
    } else if (partyId) {
      orConditions.push({ partyId });
    }
    if (partyName) {
      orConditions.push(
        { party: { equals: partyName, mode: "insensitive" } },
        { account: { equals: partyName, mode: "insensitive" } }
      );
    }

    const allEntries = await prisma.ledgerEntry.findMany({
      where: {
        tenantId,
        isCancelled: false,
        OR: orConditions,
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    });

    let openingCashBal = toDec(0);
    let openingGoldBal = toDec(0);
    let openingSilverBal = toDec(0);
    const statementEntries: typeof allEntries = [];

    for (const e of allEntries) {
      if (e.date < sDate) {
        openingCashBal = addDec(openingCashBal, subDec(e.debit, e.credit));
        openingGoldBal = addDec(openingGoldBal, subDec(e.goldDebit, e.goldCredit));
        openingSilverBal = addDec(openingSilverBal, subDec(e.silverDebit, e.silverCredit));
      } else if (e.date >= sDate && e.date <= eDate) {
        statementEntries.push(e);
      }
    }

    openingCashBal = roundCash(openingCashBal);
    openingGoldBal = roundMetal(openingGoldBal);
    openingSilverBal = roundMetal(openingSilverBal);

    let runningCash = openingCashBal;
    let runningGold = openingGoldBal;
    let runningSilver = openingSilverBal;
    let periodCashDebit = toDec(0);
    let periodCashCredit = toDec(0);
    let periodGoldDebit = toDec(0);
    let periodGoldCredit = toDec(0);
    let periodSilverDebit = toDec(0);
    let periodSilverCredit = toDec(0);

    const formattedEntries = statementEntries.map((e) => {
      periodCashDebit = addDec(periodCashDebit, e.debit);
      periodCashCredit = addDec(periodCashCredit, e.credit);
      periodGoldDebit = addDec(periodGoldDebit, e.goldDebit);
      periodGoldCredit = addDec(periodGoldCredit, e.goldCredit);
      periodSilverDebit = addDec(periodSilverDebit, e.silverDebit);
      periodSilverCredit = addDec(periodSilverCredit, e.silverCredit);

      runningCash = roundCash(addDec(runningCash, subDec(e.debit, e.credit)));
      runningGold = roundMetal(addDec(runningGold, subDec(e.goldDebit, e.goldCredit)));
      runningSilver = roundMetal(addDec(runningSilver, subDec(e.silverDebit, e.silverCredit)));

      return {
        ...serializeLedgerEntry(e),
        runningBalance: decNum(runningCash.abs()),
        balanceType: runningCash.gt(0) ? "Lena Hai" : runningCash.lt(0) ? "Dena Hai" : "Settled",
        runningGoldBalance: decNum(runningGold.abs()),
        goldBalanceType: runningGold.gt(0) ? "Gold Lena" : runningGold.lt(0) ? "Gold Dena" : "Gold Settled",
        runningSilverBalance: decNum(runningSilver.abs()),
        silverBalanceType: runningSilver.gt(0) ? "Silver Lena" : runningSilver.lt(0) ? "Silver Dena" : "Silver Settled",
      };
    });

    const closingCashBal = roundCash(addDec(openingCashBal, subDec(periodCashDebit, periodCashCredit)));
    const closingGoldBal = roundMetal(addDec(openingGoldBal, subDec(periodGoldDebit, periodGoldCredit)));
    const closingSilverBal = roundMetal(addDec(openingSilverBal, subDec(periodSilverDebit, periodSilverCredit)));

    const customer = await prisma.customer.findFirst({
      where: { tenantId, name: { equals: partyName, mode: "insensitive" } },
    });

    res.json({
      customer: serializeCustomer(customer),
      partyName,
      startDate: sDateStr,
      endDate: eDateStr,
      openingBalance: decNum(openingCashBal.abs()),
      openingBalanceType: openingCashBal.gt(0) ? "Lena Hai" : openingCashBal.lt(0) ? "Dena Hai" : "Settled",
      periodTotalDebit: decNum(roundCash(periodCashDebit)),
      periodTotalCredit: decNum(roundCash(periodCashCredit)),
      closingBalance: decNum(closingCashBal.abs()),
      closingBalanceType: closingCashBal.gt(0) ? "Lena Hai" : closingCashBal.lt(0) ? "Dena Hai" : "Settled",
      openingGoldBalance: decNum(openingGoldBal.abs()),
      openingGoldBalanceType: openingGoldBal.gt(0) ? "Gold Lena" : openingGoldBal.lt(0) ? "Gold Dena" : "Gold Settled",
      periodGoldDebit: decNum(roundMetal(periodGoldDebit)),
      periodGoldCredit: decNum(roundMetal(periodGoldCredit)),
      closingGoldBalance: decNum(closingGoldBal.abs()),
      closingGoldBalanceType: closingGoldBal.gt(0) ? "Gold Lena" : closingGoldBal.lt(0) ? "Gold Dena" : "Gold Settled",
      openingSilverBalance: decNum(openingSilverBal.abs()),
      openingSilverBalanceType: openingSilverBal.gt(0) ? "Silver Lena" : openingSilverBal.lt(0) ? "Silver Dena" : "Silver Settled",
      periodSilverDebit: decNum(roundMetal(periodSilverDebit)),
      periodSilverCredit: decNum(roundMetal(periodSilverCredit)),
      closingSilverBalance: decNum(closingSilverBal.abs()),
      closingSilverBalanceType: closingSilverBal.gt(0) ? "Silver Lena" : closingSilverBal.lt(0) ? "Silver Dena" : "Silver Settled",
      entries: formattedEntries,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getCustomerReports = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const [customers, allLedger] = await Promise.all([
      prisma.customer.findMany({ where: { tenantId, isActive: true } }),
      prisma.ledgerEntry.findMany({ where: { tenantId, isCancelled: false } }),
    ]);

    const now = new Date();
    let totalReceivableLena = toDec(0);
    let totalPayableDena = toDec(0);
    let totalJama = toDec(0);
    let totalDiya = toDec(0);

    const outstandingList: any[] = [];
    const lenaList: any[] = [];
    const denaList: any[] = [];
    const ageing = { bucket0_30: 0, bucket31_60: 0, bucket61_90: 0, bucket90Plus: 0 };

    customers.forEach((c) => {
      const sc = serializeCustomer(c)!;
      const net = toDec(c.outstanding);
      if (net.gt(0)) {
        totalReceivableLena = addDec(totalReceivableLena, net);
        lenaList.push(sc);
        outstandingList.push({ ...sc, indicator: "Lena Hai" });
      } else if (net.lt(0)) {
        totalPayableDena = addDec(totalPayableDena, net.abs());
        denaList.push(sc);
        outstandingList.push({ ...sc, indicator: "Dena Hai" });
      }
      totalJama = addDec(totalJama, c.totalJama);
      totalDiya = addDec(totalDiya, c.totalDiya);
    });

    allLedger.forEach((entry) => {
      const dr = decNum(entry.debit);
      if (dr > 0 && entry.date) {
        const diffDays = Math.floor((now.getTime() - new Date(entry.date).getTime()) / (1000 * 3600 * 24));
        if (diffDays <= 30) ageing.bucket0_30 = decNum(roundCash(addDec(ageing.bucket0_30, dr)));
        else if (diffDays <= 60) ageing.bucket31_60 = decNum(roundCash(addDec(ageing.bucket31_60, dr)));
        else if (diffDays <= 90) ageing.bucket61_90 = decNum(roundCash(addDec(ageing.bucket61_90, dr)));
        else ageing.bucket90Plus = decNum(roundCash(addDec(ageing.bucket90Plus, dr)));
      }
    });

    res.json({
      summary: {
        totalCustomers: customers.length,
        totalReceivableLena: decNum(roundCash(totalReceivableLena)),
        totalPayableDena: decNum(roundCash(totalPayableDena)),
        netBalance: decNum(roundCash(subDec(totalReceivableLena, totalPayableDena))),
        totalJama: decNum(roundCash(totalJama)),
        totalDiya: decNum(roundCash(totalDiya)),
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
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const data = { ...req.body };

    const entry = await prisma.$transaction(async (tx) => {
      let voucher = String(data.voucher || data.vno || data.voucherNo || "").trim();
      if (!voucher) {
        let prefix = "CB";
        if (data.voucherType === "Jama" || data.voucherType === "Customer Receipt (Jama)") prefix = "JAM";
        else if (data.voucherType === "Diya" || data.voucherType === "Supplier Payment (Diya)") prefix = "DIY";
        else if (data.voucherType === "Expense" || data.voucherType === "Store Expense" || data.type === "Expense Voucher") prefix = "EXP";
        else if (data.voucherType === "Transfer") prefix = "TRF";
        voucher = await SequenceService.nextVoucherNumber(tenantId, prefix, tx);
      }

      const vno = String(data.vno || data.voucherNo || voucher);
      const party = String(data.party || data.partyName || data.account || "").trim();
      const account = String(data.account || data.party || "").trim();
      const debit = roundCash(data.debit ?? data.debitAmount ?? 0);
      const credit = roundCash(data.credit ?? data.creditAmount ?? 0);
      const particulars = String(data.particulars || data.narration || data.notes || data.remarks || "");
      const { date } = parseSafeDate(data.date);

      let customerId: string | null = null;
      let supplierId: string | null = null;
      let karigarId: string | null = null;
      let expenseHeadId: string | null = null;

      if (party) {
        if (String(data.group || "").toUpperCase().includes("EXPENSES") || String(data.type || "").includes("Expense")) {
          const eh = await tx.expenseHead.findFirst({
            where: { tenantId, name: { equals: party, mode: "insensitive" } },
          });
          if (eh) expenseHeadId = eh.id;
        }
        const cust = await findCustomerDoc(tenantId, party, data.partyId, tx);
        if (cust) customerId = cust.id;
        else {
          const sup = await tx.supplier.findFirst({
            where: { tenantId, name: { equals: party, mode: "insensitive" } },
          });
          if (sup) supplierId = sup.id;
          else {
            const kar = await tx.karigar.findFirst({
              where: { tenantId, name: { equals: party, mode: "insensitive" } },
            });
            if (kar) karigarId = kar.id;
          }
        }
      }

      const extraMetadata: Record<string, any> = {};
      for (const k of ["voucherNo", "type", "group", "goldWeight", "refNo", "remarks", "category", "expenseCategory"]) {
        if (data[k] !== undefined) extraMetadata[k] = data[k];
      }

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher,
          vno,
          partyType: expenseHeadId ? "EXPENSE" : supplierId ? "SUPPLIER" : karigarId ? "KARIGAR" : "CUSTOMER",
          customerId,
          supplierId,
          karigarId,
          expenseHeadId,
          partyId: customerId || supplierId || karigarId || expenseHeadId || String(data.partyId || ""),
          party,
          account,
          particulars,
          debit,
          credit,
          balance: roundCash(data.balance ?? 0),
          balanceType: String(data.balanceType || "Settled"),
          voucherType: String(data.voucherType || data.type || "Journal Voucher"),
          paymentMode: String(data.paymentMode || "Cash"),
          referenceNo: String(data.referenceNo || data.refNo || ""),
          metalType: String(data.metalType || "Cash"),
          goldDebit: roundMetal(data.goldDebit ?? 0),
          goldCredit: roundMetal(data.goldCredit ?? 0),
          silverDebit: roundMetal(data.silverDebit ?? 0),
          silverCredit: roundMetal(data.silverCredit ?? 0),
          fineWeight: roundMetal(data.fineWeight ?? data.goldWeight ?? 0),
          notes: String(data.notes || data.remarks || ""),
          extraMetadata: Object.keys(extraMetadata).length > 0 ? extraMetadata : Prisma.JsonNull,
          createdBy: String(data.createdBy || req.user?.name || "System Admin"),
        },
      });

      if (customerId) {
        await recalculateCustomerTotals(party, customerId, tenantId, tx);
      } else if (supplierId) {
        await recalculateSupplierTotals(party, supplierId, tenantId, tx);
      }

      return created;
    });

    res.status(201).json(serializeLedgerEntry(entry));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id || "");
    if (!isUuid(id)) {
      res.status(400).json({ error: "Invalid transaction UUID" });
      return;
    }

    const entry = await prisma.ledgerEntry.findFirst({ where: { id, tenantId } });
    if (!entry) {
      res.status(404).json({ error: "Ledger entry not found" });
      return;
    }

    if (entry.isCancelled) {
      res.json({ message: "Voucher already cancelled", id });
      return;
    }

    await prisma.$transaction(
      async (tx) => {
        const actor = req.user?.name || "System User";
        await CustomerLedgerPostingService.restockFromEntry(entry, actor, tenantId, tx);

        await tx.ledgerEntry.update({
          where: { id: entry.id },
          data: {
            isCancelled: true,
            isReversed: true,
            cancelledAt: new Date(),
            reversedAt: new Date(),
            reversedBy: actor,
            cancelledReason: "Cancelled / Voided",
          },
        });

        // If already a Reversal row isn't posted yet, create compensating reversal row cleanly
        if (entry.sourceType !== "REVERSAL" && !entry.reversalOfTransactionId) {
          const revNo = await SequenceService.nextVoucherNumber(tenantId, "REV", tx);
          await tx.ledgerEntry.create({
            data: {
              tenantId,
              date: new Date(),
              voucher: revNo,
              vno: revNo,
              partyType: entry.partyType,
              customerId: entry.customerId,
              supplierId: entry.supplierId,
              karigarId: entry.karigarId,
              expenseHeadId: entry.expenseHeadId,
              partyId: entry.partyId,
              party: entry.party,
              account: entry.account,
              particulars: `REVERSAL of [${entry.voucher}] (${entry.voucherType})`,
              debit: entry.credit,
              credit: entry.debit,
              goldDebit: entry.goldCredit,
              goldCredit: entry.goldDebit,
              silverDebit: entry.silverCredit,
              silverCredit: entry.silverDebit,
              metalType: entry.metalType,
              voucherType: "Reversal",
              sourceType: "REVERSAL",
              sourceId: entry.id,
              reversalOfTransactionId: entry.id,
              createdBy: actor,
            },
          });
        }

        const vNo = entry.voucher || entry.vno;
        await tx.stockMovement.updateMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ referenceId: entry.id }, ...(vNo ? [{ referenceId: vNo }] : [])],
          },
          data: { isCancelled: true },
        });

        await tx.universalLedgerEntry.updateMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ referenceId: entry.id }, ...(vNo ? [{ referenceId: vNo }, { referenceNumber: vNo }] : [])],
          },
          data: { isCancelled: true, cancelledAt: new Date(), status: "CANCELLED" },
        });

        if (entry.customerId || (entry.party && entry.partyType === "CUSTOMER")) {
          await recalculateCustomerTotals(entry.party, entry.customerId || undefined, tenantId, tx);
        } else if (entry.supplierId || (entry.party && entry.partyType === "SUPPLIER")) {
          await recalculateSupplierTotals(entry.party, entry.supplierId || undefined, tenantId, tx);
        }

        if (entry.linkedPurchaseOrderId) {
          const po = await tx.purchaseOrder.findUnique({ where: { id: entry.linkedPurchaseOrderId } });
          if (po) {
            const remPays = await tx.ledgerEntry.findMany({
              where: {
                tenantId,
                linkedPurchaseOrderId: po.id,
                isCancelled: false,
                isReversed: false,
                voucherType: { contains: "Payment", mode: "insensitive" },
              },
            });
            const totalPaid = remPays.reduce((s, p) => addDec(s, p.debit), toDec(0));
            const pendingAmt = maxDec(0, subDec(po.amount, totalPaid));
            const newStatus =
              totalPaid.gte(po.amount) && toDec(po.amount).gt(0)
                ? "PAID"
                : totalPaid.gt(0)
                ? "PARTIAL"
                : "UNPAID";

            await tx.purchaseOrder.update({
              where: { id: po.id },
              data: {
                paidAmount: roundCash(totalPaid),
                pendingAmount: roundCash(pendingAmt),
                paymentStatus: newStatus,
              },
            });
          }
        }
      },
      { timeout: 15000, maxWait: 5000 }
    );

    res.json({ message: "Voucher cancelled, inventory restocked & balances recalculated successfully", id });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getUniversalLedgerController = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const result = await LedgerService.getLedger({
      tenantId,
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

export const reconcileUniversalLedgerController = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { module = "INVENTORY", targetId } = req.query;
    const result = await LedgerService.reconcileModule({
      tenantId,
      module: module as any,
      targetId: targetId as string,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getAuditTrailController = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const logs = await prisma.auditLog.findMany({
      where: { tenantId },
      orderBy: { timestamp: "desc" },
      take: 200,
    });
    res.json(logs.map(serializeAuditLog));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
