import mongoose, { Schema, Document } from "mongoose";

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

export interface IUniversalLedgerEntry extends Document {
  transactionId: string;
  tenantId: string;
  branchId?: string;
  shopId?: string;
  module: LedgerModule;
  subModule?: string;
  transactionType: string; // e.g. PURCHASE, SALE, KARIGAR_ISSUE, KARIGAR_RETURN, STOCK_TRANSFER, JAMA, DIYA, BHAAV_KAAT, EXPENSE, ADJUSTMENT
  transactionDate: Date;
  dateStr: string;

  // Document Linkage
  referenceType: string; // e.g. INVOICE, PURCHASE_ORDER, KARIGAR_VOUCHER, STOCK_MOVEMENT, EXPENSE_VOUCHER
  referenceId: string;
  referenceNumber: string;

  // Party Details
  partyType?: LedgerPartyType;
  partyId?: string;
  partyName?: string;
  fromPartyId?: string;
  fromPartyName?: string;
  toPartyId?: string;
  toPartyName?: string;

  // Product / Stock Details
  productId?: string;
  productName?: string;
  category?: string;
  sku?: string;
  barcode?: string;
  locationId?: string;
  locationName?: string;

  // Quantities & Weights
  quantity: number;
  unit: string;
  grossWeight: number;
  stoneWeight: number;
  netWeight: number;
  purity: number; // e.g. 91.6 for 22K
  fineWeight: number;

  // Financial Values
  rate: number;
  amount: number;
  makingCharge: number;
  wastage: number;
  tax: number;
  discount: number;
  totalAmount: number;

  // Running Inventory Balances (For Stock Ledgers)
  previousBalanceQty: number;
  inQuantity: number;
  outQuantity: number;
  balanceQuantity: number;

  previousBalanceWeight: number;
  inWeight: number;
  outWeight: number;
  balanceWeight: number;

  previousBalanceFineWeight: number;
  inFineWeight: number;
  outFineWeight: number;
  balanceFineWeight: number;

  // Running Financial Balances (For Financial / Khata Ledgers)
  previousBalanceAmount: number;
  debitAmount: number;
  creditAmount: number;
  balanceAmount: number;
  balanceType?: "Lena Hai" | "Dena Hai" | "Settled";

  // Performed By & Audit
  performedBy: string;
  performedByUserId?: string;
  notes?: string;
  remarks?: string;

  // Status & Reversals
  status: "COMPLETED" | "CANCELLED" | "REVERSED" | "PENDING";
  isCancelled: boolean;
  cancelledAt?: Date;
  cancelledReason?: string;
  reversalTransactionId?: string;

  createdAt: Date;
  updatedAt: Date;
}

const UniversalLedgerEntrySchema = new Schema<IUniversalLedgerEntry>(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, default: "default-tenant", index: true },
    branchId: { type: String, default: "MAIN" },
    shopId: { type: String, default: "SHOP-1" },
    module: { type: String, required: true, index: true },
    subModule: { type: String, default: "" },
    transactionType: { type: String, required: true, index: true },
    transactionDate: { type: Date, default: Date.now, index: true },
    dateStr: { type: String, default: "" },

    referenceType: { type: String, default: "", index: true },
    referenceId: { type: String, default: "", index: true },
    referenceNumber: { type: String, default: "", index: true },

    partyType: { type: String, default: "System", index: true },
    partyId: { type: String, default: "", index: true },
    partyName: { type: String, default: "" },
    fromPartyId: { type: String, default: "" },
    fromPartyName: { type: String, default: "" },
    toPartyId: { type: String, default: "" },
    toPartyName: { type: String, default: "" },

    productId: { type: String, default: "", index: true },
    productName: { type: String, default: "" },
    category: { type: String, default: "" },
    sku: { type: String, default: "" },
    barcode: { type: String, default: "" },
    locationId: { type: String, default: "" },
    locationName: { type: String, default: "" },


    quantity: { type: Number, default: 0 },
    unit: { type: String, default: "Pcs" },
    grossWeight: { type: Number, default: 0 },

    stoneWeight: { type: Number, default: 0 },
    netWeight: { type: Number, default: 0 },
    purity: { type: Number, default: 0 },
    fineWeight: { type: Number, default: 0 },

    rate: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    makingCharge: { type: Number, default: 0 },
    wastage: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },

    previousBalanceQty: { type: Number, default: 0 },
    inQuantity: { type: Number, default: 0 },
    outQuantity: { type: Number, default: 0 },
    balanceQuantity: { type: Number, default: 0 },

    previousBalanceWeight: { type: Number, default: 0 },
    inWeight: { type: Number, default: 0 },
    outWeight: { type: Number, default: 0 },
    balanceWeight: { type: Number, default: 0 },

    previousBalanceFineWeight: { type: Number, default: 0 },
    inFineWeight: { type: Number, default: 0 },
    outFineWeight: { type: Number, default: 0 },
    balanceFineWeight: { type: Number, default: 0 },

    previousBalanceAmount: { type: Number, default: 0 },
    debitAmount: { type: Number, default: 0 },
    creditAmount: { type: Number, default: 0 },
    balanceAmount: { type: Number, default: 0 },
    balanceType: { type: String, enum: ["Lena Hai", "Dena Hai", "Settled"], default: "Settled" },

    performedBy: { type: String, default: "System Admin" },
    performedByUserId: { type: String, default: "" },
    notes: { type: String, default: "" },
    remarks: { type: String, default: "" },

    status: { type: String, enum: ["COMPLETED", "CANCELLED", "REVERSED", "PENDING"], default: "COMPLETED" },
    isCancelled: { type: Boolean, default: false },
    cancelledAt: { type: Date },
    cancelledReason: { type: String, default: "" },
    reversalTransactionId: { type: String, default: "" },
  },
  { timestamps: true, strict: false }
);

UniversalLedgerEntrySchema.index({ tenantId: 1, module: 1, transactionDate: -1 });
UniversalLedgerEntrySchema.index({ tenantId: 1, partyId: 1, transactionDate: -1 });
UniversalLedgerEntrySchema.index({ tenantId: 1, productId: 1, transactionDate: -1 });

export default mongoose.model<IUniversalLedgerEntry>("UniversalLedgerEntry", UniversalLedgerEntrySchema);

