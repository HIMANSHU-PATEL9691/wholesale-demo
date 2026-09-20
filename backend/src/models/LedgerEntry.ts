import mongoose, { Schema, Document } from "mongoose";

export interface IGoldItemDetails {
  lotId?: string;
  barcode?: string;
  lot?: string;
  sku?: string;
  itemName?: string;
  category?: string;
  subCategory?: string;
  designNumber?: string;
  metal?: string;
  purity?: string;
  tunch?: number;
  wstg?: number;
  stamp?: string;
  grossWeight?: number;
  stoneWeight?: number;
  lessWeight?: number;
  netWeight?: number;
  goldFineWeight?: number;
  silverFineWeight?: number;
  ratePerGram?: number;
  makingCharge?: number;
  makingChargeType?: "Per Gram" | "Per Piece" | "Percentage" | "Flat";
  labourRate?: number;
  otherCharges?: number;
  metalValue?: number;
  makingAmount?: number;
  totalAmount?: number;
  inventoryDeducted?: boolean;
}

export interface ILedgerEntry extends Document {
  date: string;
  voucher: string;
  vno?: string;
  party?: string;
  partyId?: string;
  account?: string;
  particulars: string;
  debit: number;
  credit: number;
  balance: number;
  balanceType?: "Lena Hai" | "Dena Hai" | "Settled";
  voucherType: string; // Credit Sale, Cash Sale, Purchase, Sales Return, Purchase Return, Jama, Diya, Gold Jama, Gold Diya, Bhaav Kaat / Rate Cut, Give Gold Item, Advance Received, Advance Paid, Credit Note, Debit Note, Manual Adjustment, Opening Balance
  paymentMode?: "Cash" | "Bank" | "UPI" | "Cheque" | "Other";
  referenceNo?: string;
  linkedInvoiceId?: string;
  linkedInvoiceNo?: string;
  allocatedInvoiceIds?: string[];
  // Fine Gold / Metal Khata Fields
  metalType?: "Gold" | "Silver" | "Cash" | "Both" | "Multi";
  grossWeight?: number;
  purity?: number;
  fineWeight?: number;
  ratePerGram?: number;
  goldDebit?: number; // Fine Gold issued / Dr in grams
  goldCredit?: number; // Fine Gold received / Cr in grams
  goldBalance?: number; // Running fine gold balance in grams
  goldBalanceType?: "Gold Lena" | "Gold Dena" | "Gold Settled";

  // Fine Silver Khata Fields
  silverDebit?: number; // Fine Silver issued / Dr in grams
  silverCredit?: number; // Fine Silver received / Cr in grams
  silverBalance?: number; // Running fine silver balance in grams
  silverBalanceType?: "Silver Lena" | "Silver Dena" | "Silver Settled";
  silverGrossWeight?: number;
  silverNetWeight?: number;
  silverFineWeight?: number;
  silverTouch?: number;
  silverRate?: number;

  // Audit and Reversal Tracking
  sourceType?: string; // "COUNTER_SALE" | "PURCHASE" | "PAYMENT_SETTLEMENT" | "BHAV_KAAT" | "GIVE_GOLD_ITEM" | "MANUAL_VOUCHER" | "MIXED_SETTLEMENT" | "REVERSAL"
  sourceId?: string; // InvoiceId, ReturnId, OrderId, etc.
  settlementId?: string; // Links mixed payment entries (Cash + Gold + Silver) together
  settlementDetails?: {
    cashAmount?: number;
    paymentMode?: string;
    goldGrossWeight?: number;
    goldPurity?: number;
    goldFineWeight?: number;
    goldRate?: number;
    silverGrossWeight?: number;
    silverPurity?: number;
    silverFineWeight?: number;
    silverRate?: number;
  };
  reversalOfTransactionId?: string; // Pointer to the transaction ID that this entry reverses
  reversalReason?: string;
  isReversed?: boolean; // True if this transaction has been cancelled/reversed by a reversal entry
  reversedAt?: string;
  reversedBy?: string;
  isOpeningBalance?: boolean;

  itemDetails?: IGoldItemDetails;
  notes?: string;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelledReason?: string;
  createdBy?: string;
  updatedBy?: string;
  auditTrail?: {
    action: string;
    performedBy: string;
    timestamp: string;
    details?: string;
  }[];
}

const LedgerEntrySchema = new Schema<ILedgerEntry>(
  {
    date: { type: String, default: "" },
    voucher: { type: String, default: "" },
    vno: { type: String, default: "" },
    party: { type: String, default: "" },
    partyId: { type: String, default: "" },
    account: { type: String, default: "" },
    particulars: { type: String, default: "" },
    debit: { type: Number, default: 0 },
    credit: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    balanceType: { type: String, enum: ["Lena Hai", "Dena Hai", "Settled"], default: "Settled" },
    voucherType: { type: String, default: "Journal Voucher" },
    paymentMode: { type: String, default: "Cash" },
    referenceNo: { type: String, default: "" },
    linkedInvoiceId: { type: String, default: "" },
    linkedInvoiceNo: { type: String, default: "" },
    allocatedInvoiceIds: { type: [String], default: [] },
    // Fine Gold / Metal Khata Schema Fields
    metalType: { type: String, enum: ["Gold", "Silver", "Cash", "Both", "Multi"], default: "Cash" },
    grossWeight: { type: Number, default: 0 },
    purity: { type: Number, default: 100 },
    fineWeight: { type: Number, default: 0 },
    ratePerGram: { type: Number, default: 0 },
    goldDebit: { type: Number, default: 0 },
    goldCredit: { type: Number, default: 0 },
    goldBalance: { type: Number, default: 0 },
    goldBalanceType: { type: String, enum: ["Gold Lena", "Gold Dena", "Gold Settled"], default: "Gold Settled" },

    // Fine Silver Khata Schema Fields
    silverDebit: { type: Number, default: 0 },
    silverCredit: { type: Number, default: 0 },
    silverBalance: { type: Number, default: 0 },
    silverBalanceType: { type: String, enum: ["Silver Lena", "Silver Dena", "Silver Settled"], default: "Silver Settled" },
    silverGrossWeight: { type: Number, default: 0 },
    silverNetWeight: { type: Number, default: 0 },
    silverFineWeight: { type: Number, default: 0 },
    silverTouch: { type: Number, default: 100 },
    silverRate: { type: Number, default: 0 },

    // Source Document & Reversal Audit Traceability
    sourceType: { type: String, default: "" },
    sourceId: { type: String, default: "" },
    settlementId: { type: String, default: "" },
    settlementDetails: { type: Schema.Types.Mixed },
    reversalOfTransactionId: { type: String, default: "" },
    isReversed: { type: Boolean, default: false },

    notes: { type: String, default: "" },
    isCancelled: { type: Boolean, default: false },
    cancelledAt: { type: String, default: "" },
    cancelledReason: { type: String, default: "" },
    createdBy: { type: String, default: "System Admin" },
    updatedBy: { type: String, default: "System Admin" },
    auditTrail: { type: Array, default: [] },
  },
  { timestamps: true, strict: false }
);

LedgerEntrySchema.index({ createdAt: -1 });
LedgerEntrySchema.index({ party: 1 });
LedgerEntrySchema.index({ partyId: 1 });
LedgerEntrySchema.index({ voucher: 1 });
LedgerEntrySchema.index({ date: 1 });
LedgerEntrySchema.index({ sourceType: 1, sourceId: 1 });
LedgerEntrySchema.index({ settlementId: 1 });

export default mongoose.model<ILedgerEntry>("LedgerEntry", LedgerEntrySchema);
