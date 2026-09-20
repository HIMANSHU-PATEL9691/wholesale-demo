import mongoose, { Schema, Document } from "mongoose";

export interface IOpeningBalance {
  goldFine: number;
  goldFineType: "Dr" | "Cr";
  silverFine: number;
  silverFineType: "Dr" | "Cr";
  amount: number;
  amountType: "Dr" | "Cr";
  balDate?: string;
  profitPercent?: number;
}

export interface IRunningBalance {
  goldFine: number;
  silverFine: number;
  amount: number;
}

export interface ICustomer extends Document {
  code: string;
  acNo?: string;
  name: string;
  shopName?: string;
  type: string;
  group: string; // CUSTOMER, SUPPLIER, KARIGAR, ADVANCES & RECEIVABLES, etc.
  city: string;
  state?: string;
  pincode?: string;
  address?: string;
  phone?: string;
  mobile?: string;
  whatsapp?: string;
  email?: string;
  contactPerson?: string;
  gstin?: string;
  pan?: string;
  status: "Active" | "Inactive";
  credit: number;
  creditLimit?: number;
  paymentTerms?: number; // Days
  outstanding: number; // Positive = Lena Hai (Dr / Receivable), Negative = Dena Hai (Cr / Payable)
  openingBalanceType?: "Receivable" | "Payable";
  goldBalance?: number;
  silverBalance?: number;
  openingBalance?: IOpeningBalance;
  runningBalance?: IRunningBalance;
  totalSales?: number;
  totalPurchases?: number;
  totalJama?: number;
  totalDiya?: number;
  totalGoldReceived?: number;
  totalGoldIssued?: number;
  totalSilverReceived?: number;
  totalSilverIssued?: number;
  advanceBalance?: number;
  avatarUrl?: string;
  notes?: string;
  createdBy?: string;
  updatedBy?: string;
}

const OpeningBalanceSchema = new Schema({
  goldFine: { type: Number, default: 0 },
  goldFineType: { type: String, enum: ["Dr", "Cr"], default: "Dr" },
  silverFine: { type: Number, default: 0 },
  silverFineType: { type: String, enum: ["Dr", "Cr"], default: "Dr" },
  amount: { type: Number, default: 0 },
  amountType: { type: String, enum: ["Dr", "Cr"], default: "Dr" },
  balDate: { type: String, default: "" },
  profitPercent: { type: Number, default: 0 },
});

const RunningBalanceSchema = new Schema({
  goldFine: { type: Number, default: 0 },
  silverFine: { type: Number, default: 0 },
  amount: { type: Number, default: 0 },
});

const CustomerSchema: Schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    acNo: { type: String, default: "" },
    name: { type: String, required: true },
    shopName: { type: String, default: "" },
    type: { type: String, required: true, default: "Customer" },
    group: { type: String, required: true, default: "CUSTOMER" },
    city: { type: String, default: "" },
    state: { type: String, default: "" },
    pincode: { type: String, default: "" },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    mobile: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
    email: { type: String, default: "" },
    contactPerson: { type: String, default: "" },
    gstin: { type: String, default: "" },
    pan: { type: String, default: "" },
    status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
    credit: { type: Number, default: 0 },
    creditLimit: { type: Number, default: 500000 },
    paymentTerms: { type: Number, default: 30 },
    outstanding: { type: Number, default: 0 },
    openingBalanceType: { type: String, enum: ["Receivable", "Payable"], default: "Receivable" },
    goldBalance: { type: Number, default: 0 },
    silverBalance: { type: Number, default: 0 },
    openingBalance: { type: OpeningBalanceSchema, default: () => ({}) },
    runningBalance: { type: RunningBalanceSchema, default: () => ({}) },
    totalSales: { type: Number, default: 0 },
    totalPurchases: { type: Number, default: 0 },
    totalJama: { type: Number, default: 0 },
    totalDiya: { type: Number, default: 0 },
    totalGoldReceived: { type: Number, default: 0 },
    totalGoldIssued: { type: Number, default: 0 },
    totalSilverReceived: { type: Number, default: 0 },
    totalSilverIssued: { type: Number, default: 0 },
    advanceBalance: { type: Number, default: 0 },
    avatarUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
    createdBy: { type: String, default: "System Admin" },
    updatedBy: { type: String, default: "System Admin" },
  },
  { timestamps: true }
);

CustomerSchema.index({ createdAt: -1 });
CustomerSchema.index({ name: 1 });
CustomerSchema.index({ phone: 1 });
CustomerSchema.index({ group: 1 });

export default mongoose.model<ICustomer>("Customer", CustomerSchema);
