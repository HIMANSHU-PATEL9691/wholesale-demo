import mongoose, { Schema, Document } from "mongoose";

export interface IKarigar extends Document {
  code: string;
  name: string;
  username: string;
  password?: string;
  phone: string;
  specialization: string;
  status: string;
  goldIssued: number;
  goldReturned: number;
  jobCount: number;

  // Fine Metal & Cash Balances
  fineGoldBalance: number; // gms (Positive = Karigar owes fine gold to vault, Negative = Vault owes Karigar)
  silverFineBalance: number; // gms
  diamondBalance: number; // carats (Positive = Karigar holds diamonds)
  diamondPcs: number; // pieces
  cashBalance: number; // INR (Positive = Dr / Receivable, Negative = Cr / Payable)
  openingFineGold: number;
  openingCash: number;
  balDate?: string;

  // Preset Labour Rate Contract
  labourRates?: {
    castingRatePerGm: number;
    settingRatePerPc: number;
    polishingRatePerGm: number;
  };

  // Sub-Supplier (Supplier ke Supplier) Mapping
  isSubSupplier: boolean;
  parentSupplierId?: string;
  parentSupplierName?: string;
}

const KarigarSchema: Schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, required: true },
    specialization: { type: String, default: "General Ornaments" },
    status: { type: String, default: "Active" },
    goldIssued: { type: Number, default: 0 },
    goldReturned: { type: Number, default: 0 },
    jobCount: { type: Number, default: 0 },

    fineGoldBalance: { type: Number, default: 0 },
    silverFineBalance: { type: Number, default: 0 },
    diamondBalance: { type: Number, default: 0 },
    diamondPcs: { type: Number, default: 0 },
    cashBalance: { type: Number, default: 0 },
    openingFineGold: { type: Number, default: 0 },
    openingCash: { type: Number, default: 0 },
    balDate: { type: String, default: () => new Date().toISOString().split("T")[0] },

    labourRates: {
      castingRatePerGm: { type: Number, default: 2.0 },
      settingRatePerPc: { type: Number, default: 15.0 },
      polishingRatePerGm: { type: Number, default: 1.0 },
    },

    isSubSupplier: { type: Boolean, default: false },
    parentSupplierId: { type: String, default: "" },
    parentSupplierName: { type: String, default: "" },
  },
  { timestamps: true }
);

KarigarSchema.index({ createdAt: -1 });
KarigarSchema.index({ isSubSupplier: 1 });

export default mongoose.model<IKarigar>("Karigar", KarigarSchema);
