import mongoose, { Schema, Document } from "mongoose";

export interface IInventoryAuditLog extends Document {
  tenantId: string;
  user: string;
  action: "Created" | "Updated" | "Deleted" | "Stock In" | "Stock Out" | "Adjustment" | "Transfer" | "Purchase" | "Sale" | "Return";
  productId: string;
  productName: string;
  sku: string;
  previousValue: string;
  newValue: string;
  quantityDiff: number;
  weightDiff: number;
  reference: string;
  date: Date;
  ipAddress: string;
  device: string;
}

const InventoryAuditLogSchema = new Schema<IInventoryAuditLog>(
  {
    tenantId:      { type: String, default: "default-tenant", index: true },
    user:          { type: String, default: "Admin" },
    action:        { type: String, required: true },
    productId:     { type: String, default: "" },
    productName:   { type: String, default: "" },
    sku:           { type: String, default: "" },
    previousValue: { type: String, default: "" },
    newValue:      { type: String, default: "" },
    quantityDiff:  { type: Number, default: 0 },
    weightDiff:    { type: Number, default: 0 },
    reference:     { type: String, default: "" },
    date:          { type: Date, default: Date.now, index: true },
    ipAddress:     { type: String, default: "127.0.0.1" },
    device:        { type: String, default: "Web Browser" },
  },
  { timestamps: true }
);

export default mongoose.model<IInventoryAuditLog>("InventoryAuditLog", InventoryAuditLogSchema);
