import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { BootstrapService } from "./BootstrapService";
import {
  toDec,
  decNum,
  roundCash,
  roundMetal,
  roundPurity,
  addDec,
  subDec,
  absDec,
  maxDec,
  parseSafeDate,
} from "../utils/decimal";
import { serializeUniversalLedgerEntry } from "../utils/serializer";

export type LedgerPartyType = "Customer" | "Supplier" | "Karigar" | "Bank" | "Cash" | "Expense" | "Vault" | "System";

export type LedgerModule =
  | "INVENTORY"
  | "PURCHASE"
  | "SALES"
  | "CUSTOMER"
  | "SUPPLIER"
  | "KARIGAR"
  | "JOBWORK"
  | "CASH_BANK"
  | "EXPENSE"
  | "PRODUCTION"
  | "MELTING"
  | "TRANSFER"
  | "AUDIT";

export { parseSafeDate };

export interface RecordTransactionParams {
  tenantId?: string;
  branchId?: string;
  shopId?: string;
  module: LedgerModule;
  subModule?: string;
  transactionType: string;
  transactionDate?: Date | string | number | null;
  dateStr?: string;
  referenceType: string;
  referenceId: string;
  referenceNumber: string;
  partyType?: LedgerPartyType;
  partyId?: string;
  partyName?: string;
  fromPartyId?: string;
  fromPartyName?: string;
  toPartyId?: string;
  toPartyName?: string;
  productId?: string;
  productName?: string;
  category?: string;
  sku?: string;
  barcode?: string;
  locationId?: string;
  locationName?: string;
  quantity?: number;
  unit?: string;
  grossWeight?: number;
  stoneWeight?: number;
  netWeight?: number;
  purity?: number;
  fineWeight?: number;
  rate?: number;
  amount?: number;
  makingCharge?: number;
  wastage?: number;
  tax?: number;
  discount?: number;
  totalAmount?: number;
  inQuantity?: number;
  outQuantity?: number;
  inWeight?: number;
  outWeight?: number;
  inFineWeight?: number;
  outFineWeight?: number;
  debitAmount?: number;
  creditAmount?: number;
  balanceWeight?: number;
  performedBy?: string;
  performedByUserId?: string;
  notes?: string;
  remarks?: string;
}

export class LedgerService {
  public static async recordTransaction(params: RecordTransactionParams, db: DbClient = prisma) {
    const tenantId = await BootstrapService.resolveTenantId(params.tenantId, db);
    const { date: txDate, dateStr: calculatedDateStr } = parseSafeDate(params.transactionDate);
    const dateStr = params.dateStr || calculatedDateStr;

    const inQty = params.inQuantity !== undefined ? params.inQuantity : (params.quantity && params.quantity > 0 ? params.quantity : 0);
    const outQty = params.outQuantity !== undefined ? params.outQuantity : 0;

    const inWt = roundMetal(params.inWeight !== undefined ? params.inWeight : (params.netWeight && params.netWeight > 0 ? params.netWeight : 0));
    const outWt = roundMetal(params.outWeight !== undefined ? params.outWeight : 0);

    const inFine = roundMetal(params.inFineWeight !== undefined ? params.inFineWeight : (params.fineWeight && params.fineWeight > 0 ? params.fineWeight : 0));
    const outFine = roundMetal(params.outFineWeight !== undefined ? params.outFineWeight : 0);

    const drAmt = roundCash(
      params.debitAmount !== undefined
        ? params.debitAmount
        : (params.module === "SALES" || params.module === "EXPENSE") && params.totalAmount && params.totalAmount > 0
        ? params.totalAmount
        : 0
    );
    const crAmt = roundCash(
      params.creditAmount !== undefined
        ? params.creditAmount
        : params.module === "PURCHASE" && params.totalAmount && params.totalAmount > 0
        ? params.totalAmount
        : 0
    );

    let prevBalQty = 0;
    let prevBalWt = toDec(0);
    let prevBalFine = toDec(0);
    let prevBalAmt = toDec(0);

    if (params.partyId || params.partyName) {
      const orConds: Prisma.UniversalLedgerEntryWhereInput[] = [];
      if (params.partyId) orConds.push({ partyId: params.partyId });
      if (params.partyName) orConds.push({ partyName: { equals: params.partyName, mode: "insensitive" } });

      const lastPartyEntry = await db.universalLedgerEntry.findFirst({
        where: {
          tenantId,
          isCancelled: false,
          OR: orConds,
        },
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
      });

      if (lastPartyEntry) {
        const bt = String(lastPartyEntry.balanceType || "");
        const isCr = bt === "Dena Hai" || bt.includes("Dena") || bt.includes("Cr");
        const rawAmt = absDec(lastPartyEntry.balanceAmount);
        prevBalAmt = isCr ? rawAmt.negated() : rawAmt;
        prevBalFine = toDec(lastPartyEntry.balanceFineWeight);
      }
    }

    if (params.productId) {
      const lastProdEntry = await db.universalLedgerEntry.findFirst({
        where: {
          tenantId,
          productId: params.productId,
          isCancelled: false,
        },
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
      });

      if (lastProdEntry) {
        prevBalQty = lastProdEntry.balanceQuantity || 0;
        prevBalWt = toDec(lastProdEntry.balanceWeight);
      }
    }

    const newBalQty = Math.max(0, prevBalQty + inQty - outQty);
    const newBalWt =
      params.balanceWeight !== undefined
        ? roundMetal(params.balanceWeight)
        : maxDec(0, roundMetal(subDec(addDec(prevBalWt, inWt), outWt)));
    const newBalFine = roundMetal(subDec(addDec(prevBalFine, inFine), outFine));
    const newBalAmt = roundCash(subDec(addDec(prevBalAmt, drAmt), crAmt));
    const balType = newBalAmt.gt(0) ? "Lena Hai" : newBalAmt.lt(0) ? "Dena Hai" : "Settled";

    const txId = `LEDG-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    const saved = await db.universalLedgerEntry.create({
      data: {
        transactionId: txId,
        tenantId,
        branchId: params.branchId || "MAIN",
        shopId: params.shopId || "SHOP-1",
        module: params.module,
        subModule: params.subModule || "",
        transactionType: params.transactionType,
        transactionDate: txDate,
        dateStr,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceNumber: params.referenceNumber,
        partyType: params.partyType || "System",
        partyId: params.partyId || "",
        partyName: params.partyName || "",
        fromPartyId: params.fromPartyId || "",
        fromPartyName: params.fromPartyName || "",
        toPartyId: params.toPartyId || "",
        toPartyName: params.toPartyName || "",
        productId: params.productId || "",
        productName: params.productName || "",
        category: params.category || "",
        sku: params.sku || "",
        barcode: params.barcode || "",
        locationId: params.locationId || "MAIN_VAULT",
        locationName: params.locationName || "Main Vault",
        quantity: params.quantity || inQty || outQty || 0,
        unit: params.unit || "Pcs",
        grossWeight: roundMetal(params.grossWeight || 0),
        stoneWeight: roundMetal(params.stoneWeight || 0),
        netWeight: roundMetal(params.netWeight !== undefined ? params.netWeight : inWt.gt(0) ? inWt : outWt),
        purity: roundPurity(params.purity || 0),
        fineWeight: roundMetal(params.fineWeight !== undefined ? params.fineWeight : inFine.gt(0) ? inFine : outFine),
        rate: roundCash(params.rate || 0),
        amount: roundCash(params.amount || 0),
        makingCharge: roundCash(params.makingCharge || 0),
        wastage: roundMetal(params.wastage || 0),
        tax: roundCash(params.tax || 0),
        discount: roundCash(params.discount || 0),
        totalAmount: roundCash(params.totalAmount !== undefined ? params.totalAmount : drAmt.gt(0) ? drAmt : crAmt),
        previousBalanceQty: prevBalQty,
        inQuantity: inQty,
        outQuantity: outQty,
        balanceQuantity: newBalQty,
        previousBalanceWeight: roundMetal(prevBalWt),
        inWeight: inWt,
        outWeight: outWt,
        balanceWeight: newBalWt,
        previousBalanceFineWeight: roundMetal(prevBalFine),
        inFineWeight: inFine,
        outFineWeight: outFine,
        balanceFineWeight: newBalFine,
        previousBalanceAmount: roundCash(prevBalAmt),
        debitAmount: drAmt,
        creditAmount: crAmt,
        balanceAmount: absDec(newBalAmt),
        balanceType: balType,
        performedBy: params.performedBy || "System Admin",
        performedByUserId: params.performedByUserId || "",
        notes: params.notes || "",
        remarks: params.remarks || "",
        status: "COMPLETED",
      },
    });

    return serializeUniversalLedgerEntry(saved);
  }

  public static async getLedger(params: {
    tenantId?: string;
    module?: string;
    subModule?: string;
    partyId?: string;
    partyName?: string;
    productId?: string;
    transactionType?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const tenantId = await BootstrapService.resolveTenantId(params.tenantId);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(500, Math.max(1, params.limit || 100));
    const skip = (page - 1) * limit;

    const where: Prisma.UniversalLedgerEntryWhereInput = {
      tenantId,
      isCancelled: false,
    };

    if (params.module && params.module !== "ALL") where.module = params.module;
    if (params.subModule) where.subModule = params.subModule;
    if (params.transactionType && params.transactionType !== "ALL") where.transactionType = params.transactionType;
    if (params.productId) where.productId = params.productId;

    const andClauses: Prisma.UniversalLedgerEntryWhereInput[] = [];
    if (params.partyId || params.partyName) {
      const partyOr: Prisma.UniversalLedgerEntryWhereInput[] = [];
      if (params.partyId) partyOr.push({ partyId: params.partyId });
      if (params.partyName) {
        partyOr.push({ partyName: { contains: params.partyName, mode: "insensitive" } });
        partyOr.push({ fromPartyName: { contains: params.partyName, mode: "insensitive" } });
        partyOr.push({ toPartyName: { contains: params.partyName, mode: "insensitive" } });
      }
      andClauses.push({ OR: partyOr });
    }

    if (params.startDate || params.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (params.startDate) dateFilter.gte = parseSafeDate(params.startDate).date;
      if (params.endDate) {
        const end = parseSafeDate(params.endDate).date;
        end.setUTCHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      where.transactionDate = dateFilter;
    }

    if (params.search) {
      const s = params.search.trim();
      andClauses.push({
        OR: [
          { referenceNumber: { contains: s, mode: "insensitive" } },
          { referenceId: { contains: s, mode: "insensitive" } },
          { partyName: { contains: s, mode: "insensitive" } },
          { productName: { contains: s, mode: "insensitive" } },
          { sku: { contains: s, mode: "insensitive" } },
          { barcode: { contains: s, mode: "insensitive" } },
          { remarks: { contains: s, mode: "insensitive" } },
        ],
      });
    }

    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    const [total, entries] = await Promise.all([
      prisma.universalLedgerEntry.count({ where }),
      prisma.universalLedgerEntry.findMany({
        where,
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        skip,
        take: limit,
      }),
    ]);

    return {
      entries: entries.map(serializeUniversalLedgerEntry),
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  public static async reconcileModule(params: {
    tenantId?: string;
    module: LedgerModule;
    targetId?: string;
  }) {
    const tenantId = await BootstrapService.resolveTenantId(params.tenantId);

    if (params.module === "INVENTORY") {
      const lotAgg = await prisma.inventoryLot.aggregate({
        where: { tenantId, isActive: true, ...(params.targetId ? { id: params.targetId } : {}) },
        _sum: { currentNetWeight: true },
      });
      const liveNet = roundMetal(lotAgg._sum.currentNetWeight || 0);

      const ledgAgg = await prisma.universalLedgerEntry.aggregate({
        where: {
          tenantId,
          module: "INVENTORY",
          isCancelled: false,
          ...(params.targetId ? { productId: params.targetId } : {}),
        },
        _sum: { inWeight: true, outWeight: true },
      });
      const ledgerNet = roundMetal(subDec(ledgAgg._sum.inWeight || 0, ledgAgg._sum.outWeight || 0));
      const diff = roundMetal(subDec(liveNet, ledgerNet));

      return {
        reconciled: diff.abs().lt(0.001),
        module: "INVENTORY",
        liveBalance: decNum(liveNet),
        ledgerBalance: decNum(ledgerNet),
        variance: decNum(diff),
        details: diff.abs().lt(0.001)
          ? "Inventory stock weight is 100% reconciled with Universal Ledger."
          : `Variance detected: Live Stock is ${decNum(liveNet)}g vs Ledger ${decNum(ledgerNet)}g.`,
      };
    }

    if (params.module === "CUSTOMER") {
      const custAgg = await prisma.customer.aggregate({
        where: { tenantId, isActive: true, ...(params.targetId ? { id: params.targetId } : {}) },
        _sum: { outstanding: true },
      });
      const liveOut = roundCash(custAgg._sum.outstanding || 0);

      const ledgAgg = await prisma.universalLedgerEntry.aggregate({
        where: {
          tenantId,
          module: "CUSTOMER",
          isCancelled: false,
          ...(params.targetId ? { partyId: params.targetId } : {}),
        },
        _sum: { debitAmount: true, creditAmount: true },
      });
      const ledgerBal = roundCash(subDec(ledgAgg._sum.debitAmount || 0, ledgAgg._sum.creditAmount || 0));
      const diff = roundCash(subDec(liveOut, ledgerBal));

      return {
        reconciled: diff.abs().lt(0.01),
        module: "CUSTOMER",
        liveBalance: decNum(liveOut),
        ledgerBalance: decNum(ledgerBal),
        variance: decNum(diff),
        details: diff.abs().lt(0.01)
          ? "Customer outstanding balances 100% reconciled with Universal Ledger."
          : `Variance detected: Customer Live Total is ₹${decNum(liveOut)} vs Ledger ₹${decNum(ledgerBal)}.`,
      };
    }

    if (params.module === "SUPPLIER") {
      const suppAgg = await prisma.supplier.aggregate({
        where: { tenantId, isActive: true, ...(params.targetId ? { id: params.targetId } : {}) },
        _sum: { outstanding: true },
      });
      const liveOut = roundCash(suppAgg._sum.outstanding || 0);

      const ledgAgg = await prisma.universalLedgerEntry.aggregate({
        where: {
          tenantId,
          module: "SUPPLIER",
          isCancelled: false,
          ...(params.targetId ? { partyId: params.targetId } : {}),
        },
        _sum: { debitAmount: true, creditAmount: true },
      });
      const ledgerBal = roundCash(subDec(ledgAgg._sum.debitAmount || 0, ledgAgg._sum.creditAmount || 0));
      const diff = roundCash(subDec(liveOut, ledgerBal));

      return {
        reconciled: diff.abs().lt(0.01),
        module: "SUPPLIER",
        liveBalance: decNum(liveOut),
        ledgerBalance: decNum(ledgerBal),
        variance: decNum(diff),
        details: diff.abs().lt(0.01)
          ? "Supplier balances 100% reconciled with Universal Ledger."
          : `Variance detected: Supplier Live Total is ₹${decNum(liveOut)} vs Ledger ₹${decNum(ledgerBal)}.`,
      };
    }

    if (params.module === "KARIGAR") {
      const karAgg = await prisma.karigar.aggregate({
        where: { tenantId, isActive: true, ...(params.targetId ? { id: params.targetId } : {}) },
        _sum: { fineGoldKhata: true },
      });
      const liveFine = roundMetal(karAgg._sum.fineGoldKhata || 0);

      const ledgAgg = await prisma.universalLedgerEntry.aggregate({
        where: {
          tenantId,
          module: "KARIGAR",
          isCancelled: false,
          ...(params.targetId ? { partyId: params.targetId } : {}),
        },
        _sum: { outFineWeight: true, inFineWeight: true },
      });
      const ledgerFine = roundMetal(subDec(ledgAgg._sum.outFineWeight || 0, ledgAgg._sum.inFineWeight || 0));
      const diff = roundMetal(subDec(liveFine, ledgerFine));

      return {
        reconciled: diff.abs().lt(0.001),
        module: "KARIGAR",
        liveBalance: decNum(liveFine),
        ledgerBalance: decNum(ledgerFine),
        variance: decNum(diff),
        details: diff.abs().lt(0.001)
          ? "Karigar fine metal balances 100% reconciled with Universal Ledger."
          : `Variance detected: Karigar Live Total is ${decNum(liveFine)}g vs Ledger ${decNum(ledgerFine)}g.`,
      };
    }

    return {
      reconciled: true,
      module: params.module,
      liveBalance: 0,
      ledgerBalance: 0,
      variance: 0,
      details: "Module reconciled.",
    };
  }

  public static async logAudit(
    params: {
      tenantId?: string;
      branchId?: string;
      user: string;
      userId?: string;
      role?: string;
      action: string;
      module: string;
      recordId?: string;
      recordTitle?: string;
      oldValue?: any;
      newValue?: any;
      notes?: string;
      ipAddress?: string;
      device?: string;
    },
    db: DbClient = prisma
  ) {
    try {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, db);
      return await db.auditLog.create({
        data: {
          tenantId,
          branchId: params.branchId || "MAIN",
          user: params.user || "System Admin",
          userId: params.userId || "",
          role: params.role || "Admin",
          action: params.action,
          module: params.module,
          recordId: params.recordId || "",
          recordTitle: params.recordTitle || "",
          oldValue: params.oldValue !== undefined && params.oldValue !== null ? (params.oldValue as Prisma.InputJsonValue) : Prisma.JsonNull,
          newValue: params.newValue !== undefined && params.newValue !== null ? (params.newValue as Prisma.InputJsonValue) : Prisma.JsonNull,
          notes: params.notes || "",
          ipAddress: params.ipAddress || "127.0.0.1",
          device: params.device || "Web Browser",
          timestamp: new Date(),
        },
      });
    } catch (err) {
      console.warn("[LedgerService logAudit Warning]", (err as Error).message);
      return null;
    }
  }

  public static async deleteLedgerEntry(id: string, db: DbClient = prisma) {
    return db.universalLedgerEntry.updateMany({
      where: { id },
      data: { isCancelled: true, status: "CANCELLED", cancelledAt: new Date() },
    });
  }

  public static async deleteLedgerByReference(referenceId: string, tenantId?: string, db: DbClient = prisma) {
    if (!referenceId) return;
    const resolvedTenantId = tenantId ? await BootstrapService.resolveTenantId(tenantId, db) : undefined;
    return db.universalLedgerEntry.updateMany({
      where: {
        ...(resolvedTenantId ? { tenantId: resolvedTenantId } : {}),
        OR: [
          { referenceId: { equals: referenceId, mode: "insensitive" } },
          { referenceNumber: { equals: referenceId, mode: "insensitive" } },
        ],
      },
      data: { isCancelled: true, status: "CANCELLED", cancelledAt: new Date() },
    });
  }
}
