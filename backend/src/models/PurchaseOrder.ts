import mongoose, { Schema, Document } from "mongoose";

export interface IPurchaseOrder extends Document {
  no: string;
  date: string;
  supplier: string;
  metal: string;
  weight: number;
  amount: number;
  stage: string;
  status: string;
}

const PurchaseOrderSchema: Schema = new Schema(
  {
    no: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    supplier: { type: String, required: true },
    metal: { type: String, required: true },
    weight: { type: Number, required: true },
    amount: { type: Number, required: true },
    stage: { type: String, required: true },
    status: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<IPurchaseOrder>("PurchaseOrder", PurchaseOrderSchema);
