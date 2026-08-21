import mongoose, { Schema, Document } from "mongoose";

export interface IStockTransferItem {
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  quantity: number;
  grossWeight: number;
  netWeight: number;
  unitCost: number;
  totalValue: number;
}

export interface IStockTransfer extends Document {
  transferNumber: string;
  tenantId: string;
  date: Date;
  fromLocationId: string;
  fromLocationName: string;
  toLocationId: string;
  toLocationName: string;
  items: IStockTransferItem[];
  totalQuantity: number;
  totalGrossWeight: number;
  totalNetWeight: number;
  totalValue: number;
  status: "DRAFT" | "SENT" | "RECEIVED" | "CANCELLED";
  createdBy: string;
  approvedBy?: string;
  remarks: string;
}

const StockTransferSchema = new Schema<IStockTransfer>(
  {
    transferNumber:   { type: String, required: true, unique: true },
    tenantId:         { type: String, default: "default-tenant", index: true },
    date:             { type: Date, default: Date.now },
    fromLocationId:   { type: String, required: true },
    fromLocationName: { type: String, required: true },
    toLocationId:     { type: String, required: true },
    toLocationName:   { type: String, required: true },
    items: [
      {
        productId:   { type: String, required: true },
        productName: { type: String, default: "" },
        sku:         { type: String, default: "" },
        barcode:     { type: String, default: "" },
        quantity:    { type: Number, default: 1 },
        grossWeight: { type: Number, default: 0 },
        netWeight:   { type: Number, default: 0 },
        unitCost:    { type: Number, default: 0 },
        totalValue:  { type: Number, default: 0 },
      },
    ],
    totalQuantity:    { type: Number, default: 0 },
    totalGrossWeight: { type: Number, default: 0 },
    totalNetWeight:   { type: Number, default: 0 },
    totalValue:       { type: Number, default: 0 },
    status:           { type: String, default: "DRAFT", index: true },
    createdBy:        { type: String, default: "Admin" },
    approvedBy:       { type: String, default: "" },
    remarks:          { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model<IStockTransfer>("StockTransfer", StockTransferSchema);
