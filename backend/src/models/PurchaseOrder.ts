import mongoose, { Schema, Document } from "mongoose";

export interface IPurchaseOrder extends Document {
  no: string;
  date: string;
  supplier: string;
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
  stage: string;
  status: string;
  jobworkRefs?: string[];
}

const PurchaseOrderSchema: Schema = new Schema(
  {
    no: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    supplier: { type: String, required: true },
    itemName: { type: String, default: "Inward Bullion Stock" },
    metal: { type: String, required: true },
    purity: { type: String, default: "916 (22K)" },
    weight: { type: Number, required: true },
    fineGoldWeight: { type: Number, default: 0 },
    issuedWeight: { type: Number, default: 0 },
    remainingWeight: { type: Number, default: 0 },
    pieces: { type: Number, default: 1 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, required: true },
    stage: { type: String, required: true },
    status: { type: String, required: true },
    jobworkRefs: { type: [String], default: [] },
  },
  { timestamps: true }
);

PurchaseOrderSchema.index({ createdAt: -1 });
PurchaseOrderSchema.index({ status: 1 });

export default mongoose.model<IPurchaseOrder>("PurchaseOrder", PurchaseOrderSchema);
