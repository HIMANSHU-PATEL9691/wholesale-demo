import mongoose, { Schema, Document } from "mongoose";

export interface IKarigarVoucherItem {
  sourceLotId?: string;
  tagNo?: string;
  itemName: string;
  category?: string;
  pieces?: number;
  remarks?: string;
  stamp?: string;
  grossWeight?: number;
  lessWeight?: number;
  netWeight?: number;
  tunch?: number;
  wastage?: number;
  rate?: number;
  diamondWeight?: number;
  labour?: number;
  calcOn?: string;
  fineGold?: number;
  total?: number;
}

export interface IKarigarVoucher extends Document {
  voucherType: "ISSUE" | "RECEIVE";
  series: string;
  billNo: string;
  date: string;
  karigarId: string;
  karigarName: string;
  groupName?: string;
  isFinalVoucher?: boolean;
  isPendingStage?: boolean;
  stageStatus?: "STAGE1_SAVED" | "STAGE2_SAVED" | "COMPLETED" | "NONE";
  narration?: string;
  items: IKarigarVoucherItem[];

  totalGrossWeight: number;
  totalLessWeight: number;
  totalNetWeight: number;
  totalDiamondWeight: number;
  totalDiamondPcs: number;
  totalFineGold: number;
  totalLabour?: number;
  totalAmount?: number;

  lastBalance?: number;
  netBalance?: number;
  openingDiaWeight?: number;
  closingDiaWeight?: number;
  openingDiaPcs?: number;
  closingDiaPcs?: number;
  tenantId?: string;
  createdBy?: string;
}

const KarigarVoucherItemSchema = new Schema({
  sourceLotId: { type: String, default: "" },
  tagNo: { type: String, default: "" },
  itemName: { type: String, required: true },
  category: { type: String, default: "Gold Jewellery" },
  pieces: { type: Number, default: 0 },
  remarks: { type: String, default: "" },
  stamp: { type: String, default: "" },
  grossWeight: { type: Number, default: 0 },
  lessWeight: { type: Number, default: 0 },
  netWeight: { type: Number, default: 0 },
  tunch: { type: Number, default: 0 },
  wastage: { type: Number, default: 0 },
  rate: { type: Number, default: 0 },
  diamondWeight: { type: Number, default: 0 },
  labour: { type: Number, default: 0 },
  calcOn: { type: String, default: "Wt" },
  fineGold: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
});

const KarigarVoucherSchema: Schema = new Schema(
  {
    voucherType: { type: String, required: true, enum: ["ISSUE", "RECEIVE"] },
    series: { type: String, default: "STK ISSUE M" },
    billNo: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    karigarId: { type: String, required: true },
    karigarName: { type: String, required: true },
    groupName: { type: String, default: "KARIGAR" },
    isFinalVoucher: { type: Boolean, default: true },
    isPendingStage: { type: Boolean, default: false },
    stageStatus: { type: String, default: "NONE" },
    narration: { type: String, default: "" },
    items: { type: [KarigarVoucherItemSchema], default: [] },

    totalGrossWeight: { type: Number, default: 0 },
    totalLessWeight: { type: Number, default: 0 },
    totalNetWeight: { type: Number, default: 0 },
    totalDiamondWeight: { type: Number, default: 0 },
    totalDiamondPcs: { type: Number, default: 0 },
    totalFineGold: { type: Number, default: 0 },
    totalLabour: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },

    lastBalance: { type: Number, default: 0 },
    netBalance: { type: Number, default: 0 },
    openingDiaWeight: { type: Number, default: 0 },
    closingDiaWeight: { type: Number, default: 0 },
    openingDiaPcs: { type: Number, default: 0 },
    closingDiaPcs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

KarigarVoucherSchema.index({ createdAt: -1 });
KarigarVoucherSchema.index({ karigarId: 1, voucherType: 1 });

export default mongoose.model<IKarigarVoucher>("KarigarVoucher", KarigarVoucherSchema);
