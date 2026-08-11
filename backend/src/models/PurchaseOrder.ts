import mongoose, { Schema, Document } from "mongoose";

export interface IPurchaseOrder extends Document {
  no: string;
  date: string;
  supplier: string;
  metal: string;
  weight: number;
  fineGoldWeight?: number;
  issuedWeight?: number;
  remainingWeight?: number;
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
    metal: { type: String, required: true },
    weight: { type: Number, required: true },
    fineGoldWeight: { type: Number, default: 0 },
    issuedWeight: { type: Number, default: 0 },
    remainingWeight: { type: Number, default: 0 },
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
