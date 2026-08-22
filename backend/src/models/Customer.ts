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
  type: string;
  group: string; // CUSTOMER, SUPPLIER, KARIGAR, ADVANCES & RECEIVABLES, etc.
  city: string;
  gstin?: string;
  credit: number;
  outstanding: number;
  goldBalance?: number;
  openingBalance?: IOpeningBalance;
  runningBalance?: IRunningBalance;
  phone?: string;
  email?: string;
  contactPerson?: string;
  address?: string;
  state?: string;
  pan?: string;
  avatarUrl?: string;
  notes?: string;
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
    type: { type: String, required: true, default: "Customer" },
    group: { type: String, required: true, default: "CUSTOMER" },
    city: { type: String, default: "Surat" },
    gstin: { type: String, default: "" },
    credit: { type: Number, default: 0 },
    outstanding: { type: Number, default: 0 },
    goldBalance: { type: Number, default: 0 },
    openingBalance: { type: OpeningBalanceSchema, default: () => ({}) },
    runningBalance: { type: RunningBalanceSchema, default: () => ({}) },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    contactPerson: { type: String, default: "" },
    address: { type: String, default: "" },
    state: { type: String, default: "Gujarat" },
    pan: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

CustomerSchema.index({ createdAt: -1 });
CustomerSchema.index({ name: 1 });
CustomerSchema.index({ phone: 1 });
CustomerSchema.index({ group: 1 });

export default mongoose.model<ICustomer>("Customer", CustomerSchema);
