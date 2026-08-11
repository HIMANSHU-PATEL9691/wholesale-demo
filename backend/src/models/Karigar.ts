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
  },
  { timestamps: true }
);

KarigarSchema.index({ createdAt: -1 });
KarigarSchema.index({ username: 1 });

export default mongoose.model<IKarigar>("Karigar", KarigarSchema);
