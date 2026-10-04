import mongoose, { Schema, Document } from "mongoose";

export interface IInvoice extends Document {
  no: string;
  billNo?: string;
  type: string;
  date: string;
  party: string;
  partyName?: string;
  contactPerson?: string;
  phone?: string;
  address?: string;
  firmName?: string;
  taxable: number;
  subtotal?: number;
  discount?: number;
  oldGold?: number;
  roundOff?: number;
  gst?: number;
  total: number;
  cashAmount?: number;
  onlineAmount?: number;
  onlineType?: string;
  balanceDue?: number;
  ewb: string;
  status: string;
  items?: any[];
  goldBhavs?: any[];
  silvBhavs?: any[];
  metalReceipts?: any[];
  metalPaids?: any[];
  receipts?: any[];
  payments?: any[];
  addSundryAmount?: number;
  lessSundryAmount?: number;
  rateDiffSundryAmount?: number;
  roundOffSundryAmount?: number;
  tenantId?: string;
  createdBy?: string;
}

const InvoiceSchema: Schema = new Schema(
  {
    no: { type: String, required: true },
    billNo: { type: String },
    type: { type: String, required: true },
    date: { type: String, required: true },
    party: { type: String },
    partyName: { type: String },
    contactPerson: { type: String },
    phone: { type: String },
    address: { type: String },
    firmName: { type: String },
    taxable: { type: Number },
    subtotal: { type: Number },
    discount: { type: Number, default: 0 },
    oldGold: { type: Number, default: 0 },
    roundOff: { type: Number, default: 0 },
    gst: { type: Number, default: 0 },
    total: { type: Number, required: true },
    cashAmount: { type: Number, default: 0 },
    onlineAmount: { type: Number, default: 0 },
    onlineType: { type: String },
    balanceDue: { type: Number, default: 0 },
    ewb: { type: String, default: "—" },
    status: { type: String, required: true },
    items: { type: Array, default: [] },
  },
  { timestamps: true, strict: false }
);

InvoiceSchema.index({ createdAt: -1 });

export default mongoose.model<IInvoice>("Invoice", InvoiceSchema);
