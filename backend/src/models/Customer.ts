import mongoose, { Schema, Document } from "mongoose";

export interface ICustomer extends Document {
  code: string;
  name: string;
  type: string;
  city: string;
  gstin?: string;
  credit: number;
  outstanding: number;
  goldBalance?: number;
  group: string;
  phone?: string;
  email?: string;
  contactPerson?: string;
  address?: string;
  state?: string;
  pan?: string;
  avatarUrl?: string;
  notes?: string;
}

const CustomerSchema: Schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    city: { type: String, required: true },
    gstin: { type: String, default: "" },
    credit: { type: Number, required: true, default: 0 },
    outstanding: { type: Number, required: true, default: 0 },
    goldBalance: { type: Number, default: 0 },
    group: { type: String, required: true },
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

export default mongoose.model<ICustomer>("Customer", CustomerSchema);
