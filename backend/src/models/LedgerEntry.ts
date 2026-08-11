import mongoose, { Schema, Document } from "mongoose";

export interface ILedgerEntry extends Document {
  date: string;
  voucher: string;
  particulars: string;
  debit: number;
  credit: number;
  balance: number;
  voucherType: string;
}

const LedgerEntrySchema = new Schema<ILedgerEntry>(
  {
    date:        { type: String, default: "" },
    voucher:     { type: String, required: true },
    particulars: { type: String, default: "" },
    debit:       { type: Number, default: 0 },
    credit:      { type: Number, default: 0 },
    balance:     { type: Number, default: 0 },
    voucherType: { type: String, default: "Journal Voucher" },
  },
  { timestamps: true, strict: false }
);

LedgerEntrySchema.index({ createdAt: -1 });

export default mongoose.model<ILedgerEntry>("LedgerEntry", LedgerEntrySchema);
