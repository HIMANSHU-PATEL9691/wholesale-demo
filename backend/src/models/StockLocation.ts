import mongoose, { Schema, Document } from "mongoose";

export interface IStockLocation extends Document {
  locationId: string;
  tenantId: string;
  name: string;
  type: "Main Store" | "Warehouse" | "Counter" | "Branch" | "Godown" | "Showroom" | "Other";
  address: string;
  city: string;
  contactPerson: string;
  phone: string;
  isDefault: boolean;
  isActive: boolean;
}

const StockLocationSchema = new Schema<IStockLocation>(
  {
    locationId:    { type: String, required: true, unique: true },
    tenantId:      { type: String, default: "default-tenant", index: true },
    name:          { type: String, required: true },
    type:          { type: String, default: "Main Store" },
    address:       { type: String, default: "" },
    city:          { type: String, default: "Jaipur" },
    contactPerson: { type: String, default: "Rakesh Mehta" },
    phone:         { type: String, default: "" },
    isDefault:     { type: Boolean, default: false },
    isActive:      { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IStockLocation>("StockLocation", StockLocationSchema);
