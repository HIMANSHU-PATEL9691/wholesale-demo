import mongoose, { Schema, Document } from "mongoose";

export type MovementType =
  | "OPENING"
  | "PURCHASE"
  | "PURCHASE_RETURN"
  | "SALE"
  | "SALE_RETURN"
  | "STOCK_IN"
  | "STOCK_OUT"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "DAMAGE"
  | "LOST"
  | "FOUND"
  | "CONSUMPTION"
  | "PRODUCTION_IN"
  | "PRODUCTION_OUT"
  | "KARIGAR_ISSUE"
  | "KARIGAR_RESTOCK";

export interface IStockMovement extends Document {
  movementId: string;
  tenantId: string;
  productId: string; // References InventoryLot._id or lot number
  productName: string;
  sku: string;
  barcode: string;
  movementType: MovementType;
  referenceType: string; // e.g. "PURCHASE", "INVOICE", "TRANSFER", "ADJUSTMENT", "OPENING", "MANUAL"
  referenceId: string;   // e.g. invoiceId, purchaseId, transferId, adjustmentId
  date: Date;
  quantityIn: number;
  quantityOut: number;
  grossWeightIn: number;
  grossWeightOut: number;
  netWeightIn: number;
  netWeightOut: number;
  stoneWeightIn: number;
  stoneWeightOut: number;
  tunch?: number;
  goldFineWeight?: number;
  rate: number;
  unitCost: number;
  totalValue: number;
  locationId: string;
  locationName: string;
  batchId: string;
  userId: string;
  userName: string;
  remarks: string;
  createdAt: Date;
  updatedAt: Date;
}

const StockMovementSchema = new Schema<IStockMovement>(
  {
    movementId:    { type: String, required: true, unique: true },
    tenantId:      { type: String, default: "default-tenant", index: true },
    productId:     { type: String, required: true, index: true },
    productName:   { type: String, default: "" },
    sku:           { type: String, default: "", index: true },
    barcode:       { type: String, default: "", index: true },
    movementType:  { type: String, required: true, index: true },
    referenceType: { type: String, default: "MANUAL", index: true },
    referenceId:   { type: String, default: "", index: true },
    date:          { type: Date, default: Date.now, index: true },
    quantityIn:    { type: Number, default: 0 },
    quantityOut:   { type: Number, default: 0 },
    grossWeightIn: { type: Number, default: 0 },
    grossWeightOut:{ type: Number, default: 0 },
    netWeightIn:   { type: Number, default: 0 },
    netWeightOut:  { type: Number, default: 0 },
    stoneWeightIn: { type: Number, default: 0 },
    stoneWeightOut:{ type: Number, default: 0 },
    tunch:         { type: Number },
    goldFineWeight:{ type: Number },
    rate:          { type: Number, default: 0 },
    unitCost:      { type: Number, default: 0 },
    totalValue:    { type: Number, default: 0 },
    locationId:    { type: String, default: "", index: true },
    locationName:  { type: String, default: "" },

    batchId:       { type: String, default: "" },
    userId:        { type: String, default: "SYSTEM" },
    userName:      { type: String, default: "Admin" },
    remarks:       { type: String, default: "" },
  },
  { timestamps: true }
);

StockMovementSchema.index({ tenantId: 1, productId: 1, date: 1 });
StockMovementSchema.index({ tenantId: 1, movementType: 1, date: -1 });

export default mongoose.model<IStockMovement>("StockMovement", StockMovementSchema);
