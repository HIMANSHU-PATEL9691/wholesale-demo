import mongoose, { Schema, Document } from "mongoose";

export interface IMetalRate extends Document {
  metal: string;
  rate: number;
  unit: string;
  change: number;
  updated: string;
  locked: boolean;
}

const MetalRateSchema: Schema = new Schema(
  {
    metal: { type: String, required: true, unique: true },
    rate: { type: Number, required: true },
    unit: { type: String, required: true, default: "per g" },
    change: { type: Number, required: true, default: 0 },
    updated: { type: String, required: true },
    locked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model<IMetalRate>("MetalRate", MetalRateSchema);
