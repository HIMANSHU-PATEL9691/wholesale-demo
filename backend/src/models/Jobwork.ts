import mongoose, { Schema, Document } from "mongoose";

export interface IJobwork extends Document {
  jobNo: string;
  karigarId: string;
  karigarName: string;
  targetPurity: string; // 18K (75%), 20K (83.3%), 22K (91.6%), 24K (99.5%)
  itemName: string;
  fineGoldIssued: number; // gms
  issueDate: string;
  expectedDate?: string;
  status: string; // "Issued / In Production" | "Completed & Inwarded"
  
  // Return / Received Details
  pieces?: number;
  grossWeight?: number;
  lessWeight?: number;
  netWeight?: number;
  touchPurity?: number;
  labourPercentage?: number;
  fineGoldReturned?: number;
  wastage?: number;
  returnDate?: string;
  savedLotId?: string; // ID of inventory lot created
}

const JobworkSchema: Schema = new Schema(
  {
    jobNo: { type: String, required: true, unique: true },
    karigarId: { type: String, required: true },
    karigarName: { type: String, required: true },
    targetPurity: { type: String, required: true, default: "22K (91.6%)" },
    itemName: { type: String, required: true },
    fineGoldIssued: { type: Number, required: true },
    issueDate: { type: String, required: true },
    expectedDate: { type: String },
    status: { type: String, default: "Issued / In Production" },
    
    pieces: { type: Number, default: 0 },
    grossWeight: { type: Number, default: 0 },
    lessWeight: { type: Number, default: 0 },
    netWeight: { type: Number, default: 0 },
    touchPurity: { type: Number, default: 91.6 },
    labourPercentage: { type: Number, default: 0 },
    fineGoldReturned: { type: Number, default: 0 },
    wastage: { type: Number, default: 0 },
    returnDate: { type: String },
    savedLotId: { type: String },
  },
  { timestamps: true }
);

export default mongoose.model<IJobwork>("Jobwork", JobworkSchema);
