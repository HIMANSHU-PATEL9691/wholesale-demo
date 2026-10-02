import UniversalLedgerEntry, { IUniversalLedgerEntry, LedgerModule, LedgerPartyType } from "../models/UniversalLedgerEntry";
import AuditLog from "../models/AuditLog";
import InventoryLot from "../models/InventoryLot";
import Customer from "../models/Customer";
import Supplier from "../models/Supplier";
import Karigar from "../models/Karigar";

export function parseSafeDate(input?: Date | string | number | null): { date: Date; dateStr: string } {
  let dateObj: Date;

  if (input instanceof Date) {
    if (!isNaN(input.getTime())) {
      dateObj = input;
    } else {
      dateObj = new Date();
    }
  } else if (typeof input === "string" && input.trim()) {
    const trimmed = input.trim();
    // Check for DD/MM/YYYY or DD-MM-YYYY (e.g., 31/10/2026 or 01-10-2026)
    const ddmmyyyyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (ddmmyyyyMatch) {
      const day = parseInt(ddmmyyyyMatch[1], 10);
      const month = parseInt(ddmmyyyyMatch[2], 10) - 1;
      const year = parseInt(ddmmyyyyMatch[3], 10);
      const parsed = new Date(year, month, day);
      dateObj = !isNaN(parsed.getTime()) ? parsed : new Date();
    } else {
      const parsed = new Date(trimmed);
      dateObj = !isNaN(parsed.getTime()) ? parsed : new Date();
    }
  } else if (typeof input === "number" && !isNaN(input)) {
    const parsed = new Date(input);
    dateObj = !isNaN(parsed.getTime()) ? parsed : new Date();
  } else {
    dateObj = new Date();
  }

  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  const dateStr = `${year}-${month}-${day}`;

  return { date: dateObj, dateStr };
}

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
  /**
   * Main Method to Record a Real Business Transaction in Universal Live Ledger
   */
  public static async recordTransaction(params: RecordTransactionParams): Promise<IUniversalLedgerEntry> {
    const tenantId = params.tenantId || "default-tenant";
    const { date: txDate, dateStr: calculatedDateStr } = parseSafeDate(params.transactionDate);
    const dateStr = params.dateStr || calculatedDateStr;

    const inQty = params.inQuantity !== undefined ? params.inQuantity : (params.quantity && params.quantity > 0 ? params.quantity : 0);
    const outQty = params.outQuantity !== undefined ? params.outQuantity : 0;

    const inWt = params.inWeight !== undefined ? params.inWeight : (params.netWeight && params.netWeight > 0 ? params.netWeight : 0);
    const outWt = params.outWeight !== undefined ? params.outWeight : 0;

    const inFine = params.inFineWeight !== undefined ? params.inFineWeight : (params.fineWeight && params.fineWeight > 0 ? params.fineWeight : 0);
    const outFine = params.outFineWeight !== undefined ? params.outFineWeight : 0;

    const drAmt = params.debitAmount !== undefined
      ? params.debitAmount
      : ((params.module === "SALES" || params.module === "EXPENSE") && params.totalAmount && params.totalAmount > 0 ? params.totalAmount : 0);
    const crAmt = params.creditAmount !== undefined
      ? params.creditAmount
      : (params.module === "PURCHASE" && params.totalAmount && params.totalAmount > 0 ? params.totalAmount : 0);

    // Fetch previous running balances for Party or Product
    let prevBalQty = 0;
    let prevBalWt = 0;
    let prevBalFine = 0;
    let prevBalAmt = 0;

    if (params.partyId || params.partyName) {
      const lastPartyEntry = await UniversalLedgerEntry.findOne({
        tenantId,
        $or: [
          ...(params.partyId ? [{ partyId: params.partyId }] : []),
          ...(params.partyName ? [{ partyName: params.partyName }] : []),
        ],
        isCancelled: { $ne: true },
      }).sort({ transactionDate: -1, createdAt: -1 });

      if (lastPartyEntry) {
        const isCr = lastPartyEntry.balanceType === "Dena Hai" || String(lastPartyEntry.balanceType).includes("Dena") || String(lastPartyEntry.balanceType).includes("Cr");
        const rawAmt = Math.abs(lastPartyEntry.balanceAmount || 0);
        prevBalAmt = isCr ? -rawAmt : rawAmt;
        prevBalFine = lastPartyEntry.balanceFineWeight || 0;
      }
    }

    if (params.productId) {
      const lastProdEntry = await UniversalLedgerEntry.findOne({
        tenantId,
        productId: params.productId,
        isCancelled: { $ne: true },
      }).sort({ transactionDate: -1, createdAt: -1 });

      if (lastProdEntry) {
        prevBalQty = lastProdEntry.balanceQuantity || 0;
        prevBalWt = lastProdEntry.balanceWeight || 0;
      }
    }

    // Compute updated running balances
    const newBalQty = Math.max(0, prevBalQty + inQty - outQty);
    const newBalWt = params.balanceWeight !== undefined ? params.balanceWeight : Math.max(0, Math.round((prevBalWt + inWt - outWt) * 1000) / 1000);
    const newBalFine = Math.round((prevBalFine + inFine - outFine) * 1000) / 1000;
    const newBalAmt = Math.round((prevBalAmt + drAmt - crAmt) * 100) / 100;
    const balType = newBalAmt > 0 ? "Lena Hai" : newBalAmt < 0 ? "Dena Hai" : "Settled";

    const txId = `LEDG-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    const entry = new UniversalLedgerEntry({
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

      quantity: params.quantity || (inQty || outQty),
      unit: params.unit || "Pcs",
      grossWeight: params.grossWeight || 0,
      stoneWeight: params.stoneWeight || 0,
      netWeight: params.netWeight || (inWt || outWt),
      purity: params.purity || 0,
      fineWeight: params.fineWeight || (inFine || outFine),

      rate: params.rate || 0,
      amount: params.amount || 0,
      makingCharge: params.makingCharge || 0,
      wastage: params.wastage || 0,
      tax: params.tax || 0,
      discount: params.discount || 0,
      totalAmount: params.totalAmount || (drAmt || crAmt),

      previousBalanceQty: prevBalQty,
      inQuantity: inQty,
      outQuantity: outQty,
      balanceQuantity: newBalQty,

      previousBalanceWeight: prevBalWt,
      inWeight: inWt,
      outWeight: outWt,
      balanceWeight: newBalWt,

      previousBalanceFineWeight: prevBalFine,
      inFineWeight: inFine,
      outFineWeight: outFine,
      balanceFineWeight: newBalFine,

      previousBalanceAmount: prevBalAmt,
      debitAmount: drAmt,
      creditAmount: crAmt,
      balanceAmount: Math.abs(newBalAmt),
      balanceType: balType,

      performedBy: params.performedBy || "System Admin",
      performedByUserId: params.performedByUserId || "",
      notes: params.notes || "",
      remarks: params.remarks || "",
      status: "COMPLETED",
    });

    const savedEntry = await entry.save();
    return savedEntry;
  }

  /**
   * Universal Query Handler for Ledgers with Pagination & Filtering
   */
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
  }): Promise<{ entries: IUniversalLedgerEntry[]; total: number; page: number; totalPages: number }> {
    const tenantId = params.tenantId || "default-tenant";
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(500, Math.max(1, params.limit || 100));
    const skip = (page - 1) * limit;

    const filter: any = { tenantId, isCancelled: { $ne: true } };

    if (params.module && params.module !== "ALL") filter.module = params.module;
    if (params.subModule) filter.subModule = params.subModule;
    if (params.transactionType && params.transactionType !== "ALL") filter.transactionType = params.transactionType;

    if (params.partyId || params.partyName) {
      filter.$or = [
        ...(params.partyId ? [{ partyId: params.partyId }] : []),
        ...(params.partyName ? [{ partyName: new RegExp(params.partyName, "i") }] : []),
        ...(params.partyName ? [{ fromPartyName: new RegExp(params.partyName, "i") }] : []),
        ...(params.partyName ? [{ toPartyName: new RegExp(params.partyName, "i") }] : []),
      ];
    }

    if (params.productId) filter.productId = params.productId;

    if (params.startDate || params.endDate) {
      filter.transactionDate = {};
      if (params.startDate) {
        const { date: sDate } = parseSafeDate(params.startDate);
        filter.transactionDate.$gte = sDate;
      }
      if (params.endDate) {
        const { date: eDate } = parseSafeDate(params.endDate);
        eDate.setHours(23, 59, 59, 999);
        filter.transactionDate.$lte = eDate;
      }
    }

    if (params.search) {
      const searchRegex = new RegExp(params.search, "i");
      filter.$or = [
        { referenceNumber: searchRegex },
        { referenceId: searchRegex },
        { partyName: searchRegex },
        { productName: searchRegex },
        { sku: searchRegex },
        { barcode: searchRegex },
        { remarks: searchRegex },
      ];
    }

    const total = await UniversalLedgerEntry.countDocuments(filter);
    const entries = await UniversalLedgerEntry.find(filter)
      .sort({ transactionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return {
      entries: entries as unknown as IUniversalLedgerEntry[],
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Perform Live Balance vs Universal Ledger Balance Reconciliation
   */
  public static async reconcileModule(params: {
    tenantId?: string;
    module: LedgerModule;
    targetId?: string;
  }): Promise<{
    reconciled: boolean;
    module: LedgerModule;
    liveBalance: number;
    ledgerBalance: number;
    variance: number;
    details: string;
    items?: any[];
  }> {
    const tenantId = params.tenantId || "default-tenant";

    if (params.module === "INVENTORY") {
      const lotQuery: any = { tenantId };
      if (params.targetId) lotQuery._id = params.targetId;
      const lots = await InventoryLot.find(lotQuery);

      let totalLiveStockNetWeight = 0;
      for (const l of lots) {
        totalLiveStockNetWeight += Number(l.currentNetWeight || l.weight || 0);
      }

      const ledgerEntries = await UniversalLedgerEntry.find({
        tenantId,
        module: "INVENTORY",
        isCancelled: { $ne: true },
        ...(params.targetId ? { productId: params.targetId } : {}),
      });

      let totalLedgerNetWeight = 0;
      for (const le of ledgerEntries) {
        totalLedgerNetWeight += (le.inWeight || 0) - (le.outWeight || 0);
      }

      const diff = Math.round((totalLiveStockNetWeight - totalLedgerNetWeight) * 1000) / 1000;
      return {
        reconciled: Math.abs(diff) < 0.001,
        module: "INVENTORY",
        liveBalance: Math.round(totalLiveStockNetWeight * 1000) / 1000,
        ledgerBalance: Math.round(totalLedgerNetWeight * 1000) / 1000,
        variance: diff,
        details: Math.abs(diff) < 0.001
          ? "Inventory stock weight is 100% reconciled with Universal Ledger."
          : `Variance detected: Live Stock is ${totalLiveStockNetWeight}g vs Ledger ${totalLedgerNetWeight}g.`,
      };
    }

    if (params.module === "CUSTOMER") {
      const custQuery: any = {};
      if (params.targetId) custQuery._id = params.targetId;
      const customers = await Customer.find(custQuery);

      let totalLiveOutstanding = 0;
      for (const c of customers) totalLiveOutstanding += c.outstanding || 0;

      const ledgerEntries = await UniversalLedgerEntry.find({
        tenantId,
        module: "CUSTOMER",
        isCancelled: { $ne: true },
        ...(params.targetId ? { partyId: params.targetId } : {}),
      });

      let totalLedgerDebitMinusCredit = 0;
      for (const le of ledgerEntries) {
        totalLedgerDebitMinusCredit += (le.debitAmount || 0) - (le.creditAmount || 0);
      }

      const diff = Math.round((totalLiveOutstanding - totalLedgerDebitMinusCredit) * 100) / 100;
      return {
        reconciled: Math.abs(diff) < 0.01,
        module: "CUSTOMER",
        liveBalance: Math.round(totalLiveOutstanding * 100) / 100,
        ledgerBalance: Math.round(totalLedgerDebitMinusCredit * 100) / 100,
        variance: diff,
        details: Math.abs(diff) < 0.01
          ? "Customer outstanding balances 100% reconciled with Universal Ledger."
          : `Variance detected: Customer Live Total is ₹${totalLiveOutstanding} vs Ledger ₹${totalLedgerDebitMinusCredit}.`,
      };
    }

    if (params.module === "SUPPLIER") {
      const suppQuery: any = {};
      if (params.targetId) suppQuery._id = params.targetId;
      const suppliers = await Supplier.find(suppQuery);

      let totalLiveDebitMinusCredit = 0;
      for (const s of suppliers) totalLiveDebitMinusCredit += s.outstanding || 0;

      const ledgerEntries = await UniversalLedgerEntry.find({
        tenantId,
        module: "SUPPLIER",
        isCancelled: { $ne: true },
        ...(params.targetId ? { partyId: params.targetId } : {}),
      });

      let totalLedgerDebitMinusCredit = 0;
      for (const le of ledgerEntries) {
        totalLedgerDebitMinusCredit += (le.debitAmount || 0) - (le.creditAmount || 0);
      }

      const diff = Math.round((totalLiveDebitMinusCredit - totalLedgerDebitMinusCredit) * 100) / 100;
      return {
        reconciled: Math.abs(diff) < 0.01,
        module: "SUPPLIER",
        liveBalance: Math.round(totalLiveDebitMinusCredit * 100) / 100,
        ledgerBalance: Math.round(totalLedgerDebitMinusCredit * 100) / 100,
        variance: diff,
        details: Math.abs(diff) < 0.01
          ? "Supplier balances 100% reconciled with Universal Ledger."
          : `Variance detected: Supplier Live Total is ₹${totalLiveDebitMinusCredit} vs Ledger ₹${totalLedgerDebitMinusCredit}.`,
      };
    }

    if (params.module === "KARIGAR") {
      const karQuery: any = {};
      if (params.targetId) karQuery._id = params.targetId;
      const karigars = await Karigar.find(karQuery);

      let totalLiveFineBalance = 0;
      for (const k of karigars) totalLiveFineBalance += k.fineGoldBalance || k.fineGoldKhata || 0;

      const ledgerEntries = await UniversalLedgerEntry.find({
        tenantId,
        module: "KARIGAR",
        isCancelled: { $ne: true },
        ...(params.targetId ? { partyId: params.targetId } : {}),
      });

      let totalLedgerFineIssuedMinusReturned = 0;
      for (const le of ledgerEntries) {
        totalLedgerFineIssuedMinusReturned += (le.outFineWeight || 0) - (le.inFineWeight || 0);
      }

      const diff = Math.round((totalLiveFineBalance - totalLedgerFineIssuedMinusReturned) * 1000) / 1000;
      return {
        reconciled: Math.abs(diff) < 0.001,
        module: "KARIGAR",
        liveBalance: Math.round(totalLiveFineBalance * 1000) / 1000,
        ledgerBalance: Math.round(totalLedgerFineIssuedMinusReturned * 1000) / 1000,
        variance: diff,
        details: Math.abs(diff) < 0.001
          ? "Karigar fine metal balances 100% reconciled with Universal Ledger."
          : `Variance detected: Karigar Live Total is ${totalLiveFineBalance}g vs Ledger ${totalLedgerFineIssuedMinusReturned}g.`,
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

  /**
   * Log User / Admin System Action in AuditLog
   */
  public static async logAudit(params: {
    tenantId?: string;
    branchId?: string;
    user: string;
    userId?: string;
    role?: string;
    action: any;
    module: string;
    recordId?: string;
    recordTitle?: string;
    oldValue?: any;
    newValue?: any;
    notes?: string;
    ipAddress?: string;
    device?: string;
  }): Promise<any> {
    try {
      const log = new AuditLog({
        tenantId: params.tenantId || "default-tenant",
        branchId: params.branchId || "MAIN",
        user: params.user || "System Admin",
        userId: params.userId || "",
        role: params.role || "Admin",
        action: params.action,
        module: params.module,
        recordId: params.recordId || "",
        recordTitle: params.recordTitle || "",
        oldValue: params.oldValue ? JSON.stringify(params.oldValue) : "",
        newValue: params.newValue ? JSON.stringify(params.newValue) : "",
        notes: params.notes || "",
        ipAddress: params.ipAddress || "127.0.0.1",
        device: params.device || "Web Browser",
        timestamp: new Date(),
      });
      return await log.save();
    } catch (err) {
      console.warn("[LedgerService logAudit Warning]", err);
    }
  }

  /**
   * Delete a specific Universal Ledger Entry physically from DB
   */
  public static async deleteLedgerEntry(id: string): Promise<any> {
    return await UniversalLedgerEntry.findByIdAndDelete(id);
  }

  /**
   * Delete all Universal Ledger Entries linked to a reference ID / number physically from DB
   */
  public static async deleteLedgerByReference(referenceId: string): Promise<any> {
    if (!referenceId) return;
    const escaped = referenceId.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
    const regex = new RegExp(`^${escaped}$`, "i");
    return await UniversalLedgerEntry.deleteMany({
      $or: [
        { referenceId: referenceId },
        { referenceId: regex },
        { referenceNumber: referenceId },
        { referenceNumber: regex },
      ],
    });
  }
}
