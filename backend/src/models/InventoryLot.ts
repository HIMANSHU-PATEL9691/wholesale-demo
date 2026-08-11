import mongoose, { Schema, Document } from "mongoose";

export interface IInventoryLot extends Document {
  lot: string;
  itemName: string;
  metal: string;
  purity: string;
  tunch: number;
  weight: number;
  grossWeight: number;
  lessWeight: number;
  pieces: number;
  warehouse: string;
  supplier: string;
  status: string;
  remark: string;
}

const InventoryLotSchema = new Schema<IInventoryLot>(
  {
    lot:         { type: String, required: true, unique: true },
    itemName:    { type: String, default: "" },
    metal:       { type: String, default: "Gold" },
    purity:      { type: String, default: "" },
    tunch:       { type: Number, default: 91.6 },
    weight:      { type: Number, default: 0 },
    grossWeight: { type: Number, default: 0 },
    lessWeight:  { type: Number, default: 0 },
    pieces:      { type: Number, default: 1 },
    warehouse:   { type: String, default: "HQ Vault (Rajkot)" },
    supplier:    { type: String, default: "" },
    status:      { type: String, default: "In Vault" },
    remark:      { type: String, default: "" },
  },
  { timestamps: true }
);

InventoryLotSchema.index({ createdAt: -1 });

export default mongoose.model<IInventoryLot>("InventoryLot", InventoryLotSchema);
