import mongoose, { Schema, Document } from "mongoose";

export interface IStockAdjustment extends Document {
  adjustmentNumber: string;
  tenantId: string;
  date: Date;
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  locationId: string;
  locationName: string;
  adjustmentType: "INCREASE" | "DECREASE";
  systemQuantity: number;
  physicalQuantity: number;
  quantityDiff: number;
  systemGrossWeight: number;
  physicalGrossWeight: number;
  grossWeightDiff: number;
  systemNetWeight: number;
  physicalNetWeight: number;
  netWeightDiff: number;
  unitCost: number;
  totalValueDiff: number;
  reason: "Physical Count Correction" | "Damage" | "Missing Stock" | "Found Stock" | "Data Correction" | "Opening Correction" | "Other";
  remarks: string;
  createdBy: string;
  status: "CONFIRMED" | "CANCELLED";
}

const StockAdjustmentSchema = new Schema<IStockAdjustment>(
  {
    adjustmentNumber:     { type: String, required: true, unique: true },
    tenantId:             { type: String, default: "default-tenant", index: true },
    date:                 { type: Date, default: Date.now },
    productId:            { type: String, required: true, index: true },
    productName:          { type: String, default: "" },
    sku:                  { type: String, default: "" },
    barcode:              { type: String, default: "" },
    locationId:           { type: String, default: "MAIN_VAULT" },
    locationName:         { type: String, default: "Main HQ Vault" },
    adjustmentType:       { type: String, required: true },
    systemQuantity:       { type: Number, default: 0 },
    physicalQuantity:     { type: Number, default: 0 },
    quantityDiff:         { type: Number, default: 0 },
    systemGrossWeight:    { type: Number, default: 0 },
    physicalGrossWeight:  { type: Number, default: 0 },
    grossWeightDiff:      { type: Number, default: 0 },
    systemNetWeight:      { type: Number, default: 0 },
    physicalNetWeight:    { type: Number, default: 0 },
    netWeightDiff:        { type: Number, default: 0 },
    unitCost:             { type: Number, default: 0 },
    totalValueDiff:       { type: Number, default: 0 },
    reason:               { type: String, default: "Physical Count Correction" },
    remarks:              { type: String, default: "" },
    createdBy:            { type: String, default: "Admin" },
    status:               { type: String, default: "CONFIRMED" },
  },
  { timestamps: true }
);

export default mongoose.model<IStockAdjustment>("StockAdjustment", StockAdjustmentSchema);
