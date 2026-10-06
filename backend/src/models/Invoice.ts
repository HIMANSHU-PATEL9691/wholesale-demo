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
  customerSnapshot?: {
    name?: string;
    code?: string;
    mobile?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    gstin?: string;
    pan?: string;
    email?: string;
    group?: string;
    type?: string;
    openingBalance?: any;
  };
  customerBalanceSnapshot?: {
    previousCash?: number;
    previousGold?: number;
    previousSilver?: number;
    currentInvoiceCash?: number;
    currentInvoiceGold?: number;
    currentInvoiceSilver?: number;
    goldReceived?: number;
    silverReceived?: number;
    cashReceived?: number;
    bhavKaatGold?: number;
    bhavKaatSilver?: number;
    closingCash?: number;
    closingGold?: number;
    closingSilver?: number;
  };
  narration?: string;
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
    customerSnapshot: { type: Object, default: {} },
    customerBalanceSnapshot: { type: Object, default: {} },
    narration: { type: String },
  },
  { timestamps: true, strict: false }
);

InvoiceSchema.index({ createdAt: -1 });

export default mongoose.model<IInvoice>("Invoice", InvoiceSchema);
