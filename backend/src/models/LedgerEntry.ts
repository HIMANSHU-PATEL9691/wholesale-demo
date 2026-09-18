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
  metalType?: "Gold" | "Silver" | "Cash";
  grossWeight?: number;
  purity?: number;
  fineWeight?: number;
  ratePerGram?: number;
  goldDebit?: number; // Fine Gold issued / Dr in grams
  goldCredit?: number; // Fine Gold received / Cr in grams
  goldBalance?: number; // Running fine gold balance in grams
  goldBalanceType?: "Gold Lena" | "Gold Dena" | "Gold Settled";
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
    metalType: { type: String, enum: ["Gold", "Silver", "Cash"], default: "Cash" },
    grossWeight: { type: Number, default: 0 },
    purity: { type: Number, default: 100 },
    fineWeight: { type: Number, default: 0 },
    ratePerGram: { type: Number, default: 0 },
    goldDebit: { type: Number, default: 0 },
    goldCredit: { type: Number, default: 0 },
    goldBalance: { type: Number, default: 0 },
    goldBalanceType: { type: String, enum: ["Gold Lena", "Gold Dena", "Gold Settled"], default: "Gold Settled" },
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

export default mongoose.model<ILedgerEntry>("LedgerEntry", LedgerEntrySchema);
