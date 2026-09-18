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

export interface ISupplier extends Document {
  code: string;
  acNo?: string;
  name: string;
  firmName?: string;
  type: string; // Bullion Dealer, Refiner, Manufacturer, Bullion Merchant
  group: string; // SUPPLIER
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
  outstanding: number; // Cash Balance (Dr / Cr)
  openingCash?: number;
  openingCashType?: "Dr" | "Cr";
  fineGoldBalance: number; // Fine Gold Balance (Dr / Cr)
  openingGold?: number;
  openingGoldType?: "Dr" | "Cr";
  silverFineBalance?: number;
  silverFineOpening?: number;
  silverFineType?: "Dr" | "Cr";
  balDate?: string;
  profitPercent?: number;
  bankDetails?: string;
  remarks?: string;
  openingBalance?: IOpeningBalance;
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

const SupplierSchema: Schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    acNo: { type: String, default: "" },
    name: { type: String, required: true },
    firmName: { type: String, default: "" },
    type: { type: String, required: true, default: "Bullion Dealer" },
    group: { type: String, required: true, default: "SUPPLIER" },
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
    outstanding: { type: Number, default: 0 },
    openingCash: { type: Number, default: 0 },
    openingCashType: { type: String, enum: ["Dr", "Cr"], default: "Dr" },
    fineGoldBalance: { type: Number, default: 0 },
    openingGold: { type: Number, default: 0 },
    openingGoldType: { type: String, enum: ["Dr", "Cr"], default: "Dr" },
    silverFineBalance: { type: Number, default: 0 },
    silverFineOpening: { type: Number, default: 0 },
    silverFineType: { type: String, enum: ["Dr", "Cr"], default: "Dr" },
    balDate: { type: String, default: () => new Date().toISOString().split("T")[0] },
    profitPercent: { type: Number, default: 0 },
    bankDetails: { type: String, default: "" },
    remarks: { type: String, default: "" },
    openingBalance: { type: OpeningBalanceSchema, default: () => ({}) },
  },
  { timestamps: true }
);

SupplierSchema.index({ createdAt: -1 });
SupplierSchema.index({ name: 1 });

export default mongoose.model<ISupplier>("Supplier", SupplierSchema);

