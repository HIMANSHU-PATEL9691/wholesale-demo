import mongoose, { Schema, Document } from "mongoose";

export interface IPurchaseOrderItem {
  itemName: string;
  stamp?: string;
  remarks?: string;
  qty: number;
  unit: string;
  grossWeight?: number;
  lessWeight?: number;
  netWeight?: number;
  tunch?: number;
  wstg?: number;
  goldFineWeight?: number;
  silverFineWeight?: number;
  rate: number;
  labourRate?: number;
  on?: string;
  otherCharges?: number;
  discountPercent?: number;
  discountAmount?: number;
  total: number;
}

export interface IPurchaseOrder extends Document {
  no: string;
  series: string; // "RD PURCHASE" | "URD PURCHASE" | "PURCHASE M"
  date: string;
  billNo?: string;
  supplier: string;
  partyDetails?: {
    address?: string;
    phone?: string;
    gstin?: string;
  };
  narration?: string;
  isFinalVoucher?: boolean;
  
  // Multi-item support
  items?: IPurchaseOrderItem[];

  // MMI Metal Settlement Dock
  metalPaidDetails?: {
    metalType?: string; // "GOLD" | "SILVER"
    grossWeight?: number;
    tunch?: number;
    fineWeight?: number;
    rate?: number;
    amount?: number;
    pieces?: number;
    narration?: string;
  }[];

  goldBhavDetails?: {
    type?: string; // "Sale" | "Purchase"
    weight?: number;
    tunch?: number;
    rate?: number;
    value?: number;
    narration?: string;
  }[];

  // Pure gold & legacy summary fields
  itemName?: string;
  metal: string;
  purity?: string;
  weight: number;
  fineGoldWeight?: number;
  issuedWeight?: number;
  remainingWeight?: number;
  pieces?: number;
  rate?: number;
  amount: number;

  // Additional charges & tax breakdown
  sundryCharges?: {
    packing?: number;
    freight?: number;
    insurance?: number;
    roundOff?: number;
  };
  taxDetails?: {
    cgst?: number;
    sgst?: number;
    igst?: number;
    totalTax?: number;
  };

  // Balances
  previousBalance?: number;
  closingBalance?: number;

  // Payment Details
  paidAmount?: number;
  pendingAmount?: number;
  paymentStatus?: "PAID" | "PARTIAL" | "UNPAID";
  paymentMode?: string;
  paymentDetails?: {
    paidAmount?: number;
    paymentMode?: string;
    paymentAccount?: string;
    paymentRemarks?: string;
  };

  stage: string;
  status: string;
  jobworkRefs?: string[];
  tenantId?: string;
  createdBy?: string;
}

const PurchaseOrderItemSchema = new Schema({
  itemName: { type: String, required: true },
  stamp: { type: String, default: "22K" },
  remarks: { type: String, default: "" },
  qty: { type: Number, required: true, default: 1 },
  unit: { type: String, default: "Gm" },
  grossWeight: { type: Number, default: 0 },
  lessWeight: { type: Number, default: 0 },
  netWeight: { type: Number, default: 0 },
  tunch: { type: Number, default: 91.6 },
  wstg: { type: Number, default: 0 },
  goldFineWeight: { type: Number, default: 0 },
  silverFineWeight: { type: Number, default: 0 },
  rate: { type: Number, default: 0 },
  labourRate: { type: Number, default: 0 },
  on: { type: String, default: "Wt" },
  otherCharges: { type: Number, default: 0 },
  discountPercent: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  total: { type: Number, required: true, default: 0 },
});

const PurchaseOrderSchema: Schema = new Schema(
  {
    no: { type: String, required: true, unique: true },
    series: { type: String, default: "PURCHASE M" },
    date: { type: String, required: true },
    billNo: { type: String, default: "" },
    supplier: { type: String, required: true },
    partyDetails: {
      address: { type: String, default: "" },
      phone: { type: String, default: "" },
      gstin: { type: String, default: "" },
    },
    narration: { type: String, default: "" },
    isFinalVoucher: { type: Boolean, default: true },
    items: { type: [PurchaseOrderItemSchema], default: [] },
    metalPaidDetails: [
      {
        metalType: { type: String, default: "GOLD" },
        grossWeight: { type: Number, default: 0 },
        tunch: { type: Number, default: 100 },
        fineWeight: { type: Number, default: 0 },
        rate: { type: Number, default: 0 },
        amount: { type: Number, default: 0 },
        pieces: { type: Number, default: 0 },
        narration: { type: String, default: "" },
      },
    ],
    goldBhavDetails: [
      {
        type: { type: String, default: "Purchase" },
        weight: { type: Number, default: 0 },
        tunch: { type: Number, default: 100 },
        rate: { type: Number, default: 0 },
        value: { type: Number, default: 0 },
        narration: { type: String, default: "" },
      },
    ],
    itemName: { type: String, default: "Inward Bullion Stock" },
    metal: { type: String, default: "Gold" },
    purity: { type: String, default: "916 (22K)" },
    weight: { type: Number, default: 0 },
    fineGoldWeight: { type: Number, default: 0 },
    issuedWeight: { type: Number, default: 0 },
    remainingWeight: { type: Number, default: 0 },
    pieces: { type: Number, default: 1 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, required: true, default: 0 },
    sundryCharges: {
      packing: { type: Number, default: 0 },
      freight: { type: Number, default: 0 },
      insurance: { type: Number, default: 0 },
      roundOff: { type: Number, default: 0 },
    },
    taxDetails: {
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      igst: { type: Number, default: 0 },
      totalTax: { type: Number, default: 0 },
    },
    previousBalance: { type: Number, default: 0 },
    closingBalance: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    pendingAmount: { type: Number, default: 0 },
    paymentStatus: { type: String, enum: ["PAID", "PARTIAL", "UNPAID"], default: "UNPAID" },
    paymentMode: { type: String, default: "CASH" },
    paymentDetails: {
      paidAmount: { type: Number, default: 0 },
      paymentMode: { type: String, default: "CASH" },
      paymentAccount: { type: String, default: "CASH" },
      paymentRemarks: { type: String, default: "" },
    },
    stage: { type: String, default: "Bullion Inward" },
    status: { type: String, default: "Approved" },
    jobworkRefs: { type: [String], default: [] },
  },
  { timestamps: true }
);

PurchaseOrderSchema.index({ createdAt: -1 });
PurchaseOrderSchema.index({ status: 1 });
PurchaseOrderSchema.index({ series: 1 });

export default mongoose.model<IPurchaseOrder>("PurchaseOrder", PurchaseOrderSchema);
