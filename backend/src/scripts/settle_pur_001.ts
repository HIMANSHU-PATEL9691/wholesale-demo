import mongoose from "mongoose";
import * as dotenv from "dotenv";
import PurchaseOrder from "../models/PurchaseOrder";
import Supplier from "../models/Supplier";
import { syncPurchaseOrderLedger } from "../controllers/orderController";

dotenv.config();
const uri = process.env.MONGODB_URI || "";

async function main() {
  console.log("Connecting to Mongo...");
  await mongoose.connect(uri);
  console.log("Connected to MongoDB.");

  const po = await PurchaseOrder.findOne({ no: "PUR-001" });
  if (!po) {
    console.log("PUR-001 not found.");
    await mongoose.disconnect();
    return;
  }

  console.log("Updating PUR-001 with full settlement...");
  po.paidAmount = po.amount; // 500000
  po.pendingAmount = 0;
  po.paymentStatus = "PAID";
  po.paymentMode = "CASH";
  po.paymentDetails = {
    paidAmount: po.amount,
    paymentMode: "CASH",
    paymentAccount: "CASH",
    paymentRemarks: "Full Payment Settlement for PUR-001",
  };

  const saved = await po.save();
  console.log("PUR-001 saved with paidAmount:", saved.paidAmount, "paymentStatus:", saved.paymentStatus);

  console.log("Syncing purchase order ledger entries and supplier totals...");
  await syncPurchaseOrderLedger(saved);

  const supp = await Supplier.findOne({ name: /himanshu/i });
  console.log("Supplier Himanshu updated:", {
    name: supp?.name,
    outstanding: supp?.outstanding,
    fineGoldBalance: supp?.fineGoldBalance,
  });

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch(console.error);
