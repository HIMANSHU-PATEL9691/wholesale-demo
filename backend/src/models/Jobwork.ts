import mongoose, { Schema, Document } from "mongoose";

export interface IStageChallan {
  challanNo: string;
  stageNo: number; // 1, 2, 3, etc.
  fromKarigarId: string;
  fromKarigarName: string;
  toKarigarId: string;
  toKarigarName: string;
  stageRole: string; // e.g. "Casting", "Stone Setting", "Polishing", "Hallmarking"
  grossWeightSent: number;
  netWeightSent: number;
  touchPurity: number;
  fineGoldEquivalent: number;
  issuedDate: string;
  status: string; // "Handed Over", "Accepted", "Completed"
  remarks?: string;
}

export interface IStoneDetail {
  stoneType: string; // CZ, Diamond, Ruby, Kundan, Emerald
  totalPcsIssued: number;
  totalPcsSet: number;
  pcsBroken: number;
  weightGms: number;
  stoneRatePerPc: number;
  totalStoneAmount: number;
}

export interface IHuidDetail {
  huidNo: string;
  hallmarkCenter: string;
  certificateNo: string;
  status: string; // "Pending", "Sent to Lab", "Certified"
  issueDate?: string;
  receiveDate?: string;
}

export interface ILabourBilling {
  labourAmount: number;
  gstPercent: number; // e.g. 5%
  gstAmount: number;
  rcmApplicable: boolean;
  paidInFineGold: number; // Fine gold weight paid for labour
  paidInCash: number; // INR cash paid for labour
  paymentStatus: string; // "Pending", "Settled"
  paymentRef?: string;
}

export interface IJobwork extends Document {
  jobNo: string;
  karigarId: string;
  karigarName: string;
  karigar1Role?: string; // e.g. "Casting / Moulding"
  karigar1Instruction?: string;
  karigar2Id?: string;
  karigar2Name?: string;
  karigar2Role?: string; // e.g. "Setting / Stone Work"
  karigar2Instruction?: string;
  karigar3Id?: string;
  karigar3Name?: string;
  karigar3Role?: string; // e.g. "Polishing / Hallmarking"
  karigar3Instruction?: string;
  purchaseRefNo?: string; // Reference to Purchase Order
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

  // MMI Multi-Karigar 3-Stage Workflow Fields
  pureGoldIssued?: number; // 100% Pure Gold Issued (gms)
  stage1MetalAdded?: number; // Metal/Alloy added in Stage 1 (gms)
  stage1Labour?: number; // Stage 1 Labour (%)
  stage2MetalAdded?: number; // Metal/Stones added in Stage 2 (gms)
  stage2Labour?: number; // Stage 2 Labour (%)
  stage3GramsSubtracted?: number; // Grams subtracted / scrap in Stage 3 (gms)
  stage3MetalAdded?: number; // Metal/Polish added in Stage 3 (gms)
  stage3Labour?: number; // Stage 3 Labour (%)
  returnedScrapWeight?: number; // Grams of scrap returned to vault (gms)
  returnedScrapPurity?: number; // Scrap Touch Purity (%)
  originalGoldLeftWithKarigar?: number; // 100% Pure Gold balance left with Karigars (gms)

  // Advanced MMI Sub-Supplier & Challan Additions
  stageChallans?: IStageChallan[];
  stoneDetails?: IStoneDetail[];
  huidDetails?: IHuidDetail;
  labourBilling?: ILabourBilling;
}

const StageChallanSchema = new Schema({
  challanNo: { type: String, required: true },
  stageNo: { type: Number, default: 1 },
  fromKarigarId: { type: String, default: "" },
  fromKarigarName: { type: String, default: "" },
  toKarigarId: { type: String, default: "" },
  toKarigarName: { type: String, default: "" },
  stageRole: { type: String, default: "Casting" },
  grossWeightSent: { type: Number, default: 0 },
  netWeightSent: { type: Number, default: 0 },
  touchPurity: { type: Number, default: 91.6 },
  fineGoldEquivalent: { type: Number, default: 0 },
  issuedDate: { type: String, default: () => new Date().toISOString().split("T")[0] },
  status: { type: String, default: "Handed Over" },
  remarks: { type: String, default: "" },
});

const StoneDetailSchema = new Schema({
  stoneType: { type: String, default: "CZ" },
  totalPcsIssued: { type: Number, default: 0 },
  totalPcsSet: { type: Number, default: 0 },
  pcsBroken: { type: Number, default: 0 },
  weightGms: { type: Number, default: 0 },
  stoneRatePerPc: { type: Number, default: 0 },
  totalStoneAmount: { type: Number, default: 0 },
});

const HuidDetailSchema = new Schema({
  huidNo: { type: String, default: "" },
  hallmarkCenter: { type: String, default: "BIS Hallmark Lab, Rajkot" },
  certificateNo: { type: String, default: "" },
  status: { type: String, default: "Pending" },
  issueDate: { type: String, default: "" },
  receiveDate: { type: String, default: "" },
});

const LabourBillingSchema = new Schema({
  labourAmount: { type: Number, default: 0 },
  gstPercent: { type: Number, default: 5 },
  gstAmount: { type: Number, default: 0 },
  rcmApplicable: { type: Boolean, default: false },
  paidInFineGold: { type: Number, default: 0 },
  paidInCash: { type: Number, default: 0 },
  paymentStatus: { type: String, default: "Pending" },
  paymentRef: { type: String, default: "" },
});

const JobworkSchema: Schema = new Schema(
  {
    jobNo: { type: String, required: true, unique: true },
    karigarId: { type: String, required: true },
    karigarName: { type: String, required: true },
    karigar1Role: { type: String, default: "Casting & Moulding" },
    karigar1Instruction: { type: String, default: "" },
    karigar2Id: { type: String, default: "" },
    karigar2Name: { type: String, default: "" },
    karigar2Role: { type: String, default: "Setting & Stone Work" },
    karigar2Instruction: { type: String, default: "" },
    karigar3Id: { type: String, default: "" },
    karigar3Name: { type: String, default: "" },
    karigar3Role: { type: String, default: "Polishing & Hallmarking" },
    karigar3Instruction: { type: String, default: "" },
    purchaseRefNo: { type: String, default: "" },
    targetPurity: { type: String, required: true, default: "22K (91.6%)" },
    itemName: { type: String, required: true },
    fineGoldIssued: { type: Number, required: true },
    issueDate: { type: String, required: true },
    expectedDate: { type: String },
    status: { type: String, default: "Issued / In Production" },
    
    // MMI Stage Details Schema
    pureGoldIssued: { type: Number, default: 0 },
    stage1MetalAdded: { type: Number, default: 0 },
    stage1Labour: { type: Number, default: 0 },
    stage2MetalAdded: { type: Number, default: 0 },
    stage2Labour: { type: Number, default: 0 },
    stage3GramsSubtracted: { type: Number, default: 0 },
    stage3MetalAdded: { type: Number, default: 0 },
    stage3Labour: { type: Number, default: 0 },
    returnedScrapWeight: { type: Number, default: 0 },
    returnedScrapPurity: { type: Number, default: 91.6 },
    originalGoldLeftWithKarigar: { type: Number, default: 0 },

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

    // Advanced MMI Schemas
    stageChallans: { type: [StageChallanSchema], default: [] },
    stoneDetails: { type: [StoneDetailSchema], default: [] },
    huidDetails: { type: HuidDetailSchema, default: () => ({}) },
    labourBilling: { type: LabourBillingSchema, default: () => ({}) },
  },
  { timestamps: true }
);

JobworkSchema.index({ createdAt: -1 });

export default mongoose.model<IJobwork>("Jobwork", JobworkSchema);
