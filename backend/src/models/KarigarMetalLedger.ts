import mongoose, { Schema, Document } from "mongoose";

export interface IKarigarMetalLedger extends Document {
  tenantId: string;
  karigarId: string;
  karigarName: string;
  jobId?: string;
  jobNumber?: string;
  voucherNo: string;
  transactionType:
    | "OPENING_BALANCE"
    | "ISSUE_TO_KARIGAR"
    | "HANDOVER_FROM_KARIGAR"
    | "HANDOVER_TO_KARIGAR"
    | "METAL_ADDED"
    | "METAL_SUBTRACTED"
    | "VAULT_RECEIPT"
    | "METAL_SETTLEMENT"
    | "ADJUSTMENT"
    | "REVERSAL";
  direction: "CREDIT" | "DEBIT" | "NONE";
  metalType: "Gold" | "Silver" | "Platinum" | "Diamond" | "Cash";
  grossWeight: number;
  fineWeight: number;
  tunch: number;
  quantity: number; // Signed (+2.000 for Credit, -1.000 for Debit)
  previousKhataBalance: number;
  khataBalanceAfter: number;
  previousJobMaterialBalance: number;
  jobMaterialBalanceAfter: number;
  referenceTransactionId?: string;
  description: string;
  createdBy: string;
  createdAt: Date;
}

const KarigarMetalLedgerSchema = new Schema<IKarigarMetalLedger>(
  {
    tenantId: { type: String, default: "default-tenant", index: true },
    karigarId: { type: String, required: true, index: true },
    karigarName: { type: String, required: true },
    jobId: { type: String, default: "" },
    jobNumber: { type: String, default: "" },
    voucherNo: { type: String, required: true, index: true },
    transactionType: { type: String, required: true },
    direction: { type: String, enum: ["CREDIT", "DEBIT", "NONE"], default: "NONE" },
    metalType: { type: String, default: "Gold" },
    grossWeight: { type: Number, default: 0 },
    fineWeight: { type: Number, default: 0 },
    tunch: { type: Number, default: 99.9 },
    quantity: { type: Number, default: 0 },
    previousKhataBalance: { type: Number, default: 0 },
    khataBalanceAfter: { type: Number, default: 0 },
    previousJobMaterialBalance: { type: Number, default: 0 },
    jobMaterialBalanceAfter: { type: Number, default: 0 },
    referenceTransactionId: { type: String, default: "" },
    description: { type: String, default: "" },
    createdBy: { type: String, default: "System Admin" },
  },
  { timestamps: true }
);

KarigarMetalLedgerSchema.index({ tenantId: 1, karigarId: 1, createdAt: -1 });
KarigarMetalLedgerSchema.index({ tenantId: 1, jobNumber: 1 });

export default mongoose.model<IKarigarMetalLedger>("KarigarMetalLedger", KarigarMetalLedgerSchema);
