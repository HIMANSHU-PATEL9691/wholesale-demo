import mongoose, { Schema, Document } from "mongoose";

export interface IKarigar extends Document {
  tenantId?: string;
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

  // Dual Balance Model:
  // 1. Physical Job Material Balance (gold currently in artisan's hands for active jobs)
  jobMaterialBalance: number; // gms

  // 2. Net Khata Balances (metal difference created: + = Credit/Shop owes, - = Debit/Karigar owes)
  fineGoldKhata: number; // gms
  silverFineKhata: number; // gms
  diamondKhataCarats: number; // carats
  diamondKhataPcs: number; // pieces
  cashKhataBalance: number; // INR

  // Legacy field aliases
  fineGoldBalance: number;
  silverFineBalance: number;
  diamondBalance: number;
  diamondPcs: number;
  cashBalance: number;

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
    tenantId: { type: String, default: "default-tenant", index: true },
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    username: { type: String, default: "" },
    password: { type: String, default: "" },
    phone: { type: String, default: "" },
    specialization: { type: String, default: "General Ornaments" },
    status: { type: String, default: "Active" },
    goldIssued: { type: Number, default: 0 },
    goldReturned: { type: Number, default: 0 },
    jobCount: { type: Number, default: 0 },

    // Physical Job Stock vs Net Khata Balances
    jobMaterialBalance: { type: Number, default: 0 },
    fineGoldKhata: { type: Number, default: 0 },
    silverFineKhata: { type: Number, default: 0 },
    diamondKhataCarats: { type: Number, default: 0 },
    diamondKhataPcs: { type: Number, default: 0 },
    cashKhataBalance: { type: Number, default: 0 },

    // Legacy fields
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
