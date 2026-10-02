import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import { connectDB } from "./src/config/db";
import InventoryLot from "./src/models/InventoryLot";
import StockMovement from "./src/models/StockMovement";
import Invoice from "./src/models/Invoice";

async function inspectDb() {
  await connectDB();
  console.log("Connected to DB");

  const lots = await InventoryLot.find();
  console.log("\n--- INVENTORY LOTS ---");
  for (const l of lots) {
    console.log({
      _id: l._id,
      lot: l.lot,
      itemName: l.itemName,
      pieces: l.pieces,
      openingQuantity: l.openingQuantity,
      currentGrossWeight: l.currentGrossWeight,
      currentNetWeight: l.currentNetWeight,
      grossWeight: l.grossWeight,
      weight: l.weight,
    });
  }

  const invoices = await Invoice.find();
  console.log("\n--- INVOICES ---");
  for (const inv of invoices) {
    console.log({
      no: inv.no,
      billNo: inv.billNo,
      items: inv.items,
    });
  }

  const movements = await StockMovement.find().sort({ createdAt: -1 }).limit(10);
  console.log("\n--- RECENT MOVEMENTS (last 10) ---");
  for (const m of movements) {
    console.log({
      movementId: m.movementId,
      productId: m.productId,
      productName: m.productName,
      movementType: m.movementType,
      referenceType: m.referenceType,
      referenceId: m.referenceId,
      quantityIn: m.quantityIn,
      quantityOut: m.quantityOut,
      netWeightOut: m.netWeightOut,
      date: m.date,
    });
  }

  await mongoose.disconnect();
  process.exit(0);
}

inspectDb().catch(e => {
  console.error(e);
  process.exit(1);
});
