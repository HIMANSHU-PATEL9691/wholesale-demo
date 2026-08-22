import mongoose, { Schema, Document } from "mongoose";

export type ProductType =
  | "Finished Product"
  | "Raw Material"
  | "Semi Finished"
  | "Component"
  | "Packaging Material"
  | "Other";

export interface IInventoryLot extends Document {
  tenantId: string;
  lot: string; // Product ID / Lot Code
  sku: string;
  barcode: string;
  itemName: string;
  productCode: string;
  category: string;
  subCategory: string;
  brand: string;
  collectionName: string;
  designNumber: string;
  hsnSac: string;
  gstRate: number;
  unit: string;
  productType: ProductType;

  // Jewellery Specific Fields
  metal: string;
  purity: string;
  stamp?: string; // e.g. 22K, 24K, 18K
  tunch: number;
  wstg?: number; // Wastage %
  goldFineWeight?: number; // Calculated Gold Fine Wt = Net.Wt * (Tunch + Wstg) / 100
  silverFineWeight?: number; // Calculated Silver Fine Wt
  grossWeight: number;
  weight: number; // Net Weight
  lessWeight: number;
  stoneWeight: number;
  stoneType: string;
  stoneQuantity: number;
  makingCharge: number;
  makingChargeType: "Per Gram" | "Per Piece" | "Percentage" | "Flat";
  ratePerGram: number;
  labourRate?: number;
  labourOn?: string; // "Wt" | "Pc"
  otherCharges?: number;
  size: string;
  color: string;
  finish: string;
  gender: string;
  occasion: string;

  // Item Master Config Flags (MMI Items Master Screenshot 3)
  itemType?: string; // "General" | "Studded" | "Bullion" | "Serial Bar"
  stockMethod?: string; // "Default" | "Barcode / Tag Wise" | "Batch Wise" | "Gross Weight Basis"
  usedInStuding?: boolean;
  allowedLossPercent?: number;
  maintainPcStock?: boolean;
  lessDetails?: boolean;
  addWstgPolish?: boolean;
  polishPercent?: number;
  displayInSale?: boolean;
  displayInPurchase?: boolean;
  displayInKarigar?: boolean;
  displayInReports?: boolean;

  // Imitation Jewellery Specific Fields
  material: string;
  plating: string;
  polish: string;
  baseMetal: string;
  artificialStone: string;
  beads: string;
  crystal: string;
  pearl: string;

  // Stock Control Fields
  openingQuantity: number;
  openingGrossWeight: number;
  openingNetWeight: number;
  openingValue: number;

  pieces: number; // Current Quantity
  currentGrossWeight: number;
  currentNetWeight: number;
  currentStockValue: number;
  reservedQuantity: number;
  availableQuantity: number;

  minimumStock: number;
  maximumStock: number;
  reorderLevel: number;
  reorderQuantity: number;

  warehouse: string;
  locationId: string;
  supplier: string;
  batchNumber: string;
  status: string;
  remark: string;
  lastSaleDate?: Date;
  lastPurchaseDate?: Date;
}

const InventoryLotSchema = new Schema<IInventoryLot>(
  {
    tenantId:            { type: String, default: "default-tenant", index: true },
    lot:                 { type: String, required: true, unique: true },
    sku:                 { type: String, default: "", index: true },
    barcode:             { type: String, default: "", index: true },
    itemName:            { type: String, default: "", index: true },
    productCode:         { type: String, default: "" },
    category:            { type: String, default: "Gold Jewellery", index: true },
    subCategory:         { type: String, default: "Necklace" },
    brand:               { type: String, default: "Ankit Jewellers" },
    collectionName:      { type: String, default: "Bridal 2026" },
    designNumber:        { type: String, default: "" },
    hsnSac:              { type: String, default: "7113" },
    gstRate:             { type: Number, default: 3.0 },
    unit:                { type: String, default: "Pcs" },
    productType:         { type: String, default: "Finished Product" },

    // Jewellery Fields
    metal:               { type: String, default: "Gold" },
    purity:              { type: String, default: "916 (22K)" },
    stamp:               { type: String, default: "22K" },
    tunch:               { type: Number, default: 91.6 },
    wstg:                { type: Number, default: 0 },
    goldFineWeight:      { type: Number, default: 0 },
    silverFineWeight:    { type: Number, default: 0 },
    grossWeight:         { type: Number, default: 0 },
    weight:              { type: Number, default: 0 }, // Net weight
    lessWeight:          { type: Number, default: 0 },
    stoneWeight:         { type: Number, default: 0 },
    stoneType:           { type: String, default: "" },
    stoneQuantity:       { type: Number, default: 0 },
    makingCharge:        { type: Number, default: 0 },
    makingChargeType:    { type: String, default: "Per Gram" },
    ratePerGram:         { type: Number, default: 0 },
    labourRate:          { type: Number, default: 0 },
    labourOn:            { type: String, default: "Wt" },
    otherCharges:        { type: Number, default: 0 },
    size:                { type: String, default: "" },
    color:               { type: String, default: "Yellow Gold" },
    finish:              { type: String, default: "Glossy" },
    gender:              { type: String, default: "Unisex" },
    occasion:            { type: String, default: "Bridal/Wedding" },

    // Item Master Config Flags
    itemType:            { type: String, default: "General" },
    stockMethod:         { type: String, default: "Default" },
    usedInStuding:       { type: Boolean, default: false },
    allowedLossPercent:  { type: Number, default: 0 },
    maintainPcStock:     { type: Boolean, default: true },
    lessDetails:         { type: Boolean, default: true },
    addWstgPolish:       { type: Boolean, default: true },
    polishPercent:       { type: Number, default: 0 },
    displayInSale:       { type: Boolean, default: true },
    displayInPurchase:   { type: Boolean, default: true },
    displayInKarigar:    { type: Boolean, default: true },
    displayInReports:    { type: Boolean, default: true },

    // Imitation Fields
    material:            { type: String, default: "" },
    plating:             { type: String, default: "" },
    polish:              { type: String, default: "" },
    baseMetal:           { type: String, default: "" },
    artificialStone:     { type: String, default: "" },
    beads:               { type: String, default: "" },
    crystal:             { type: String, default: "" },
    pearl:               { type: String, default: "" },

    // Stock Control Fields
    openingQuantity:     { type: Number, default: 0 },
    openingGrossWeight:  { type: Number, default: 0 },
    openingNetWeight:    { type: Number, default: 0 },
    openingValue:        { type: Number, default: 0 },

    pieces:              { type: Number, default: 0 }, // Current Quantity
    currentGrossWeight:  { type: Number, default: 0 },
    currentNetWeight:    { type: Number, default: 0 },
    currentStockValue:   { type: Number, default: 0 },
    reservedQuantity:    { type: Number, default: 0 },
    availableQuantity:   { type: Number, default: 0 },

    minimumStock:        { type: Number, default: 1 },
    maximumStock:        { type: Number, default: 100 },
    reorderLevel:        { type: Number, default: 5 },
    reorderQuantity:     { type: Number, default: 10 },

    warehouse:           { type: String, default: "HQ Vault (Rajkot)" },
    locationId:          { type: String, default: "MAIN_VAULT" },
    supplier:            { type: String, default: "" },
    batchNumber:         { type: String, default: "" },
    status:              { type: String, default: "In Stock" },
    remark:              { type: String, default: "" },
    lastSaleDate:        { type: Date },
    lastPurchaseDate:    { type: Date },
  },
  { timestamps: true }
);

InventoryLotSchema.index({ tenantId: 1, lot: 1 });
InventoryLotSchema.index({ tenantId: 1, barcode: 1 });
InventoryLotSchema.index({ tenantId: 1, sku: 1 });
InventoryLotSchema.index({ tenantId: 1, category: 1 });

export default mongoose.model<IInventoryLot>("InventoryLot", InventoryLotSchema);
