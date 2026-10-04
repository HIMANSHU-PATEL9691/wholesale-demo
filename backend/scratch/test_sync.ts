import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import Invoice from "../src/models/Invoice";
import Customer from "../src/models/Customer";
import LedgerEntry from "../src/models/LedgerEntry";
import { CustomerLedgerPostingService } from "../src/services/CustomerLedgerPostingService";

async function run() {
  const uri = process.env.MONGODB_URI || "mongodb+srv://ankit:ankit123@cluster0.w3h3r.mongodb.net/test?retryWrites=true&w=majority";
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  // Re-sync customer "test"
  console.log("Syncing test customer invoices & totals...");
  const res = await CustomerLedgerPostingService.recalculateTotals("test");
  console.log("Recalculated totals for test:", res);

  const testInvoices = await Invoice.find({ $or: [{ party: "test" }, { partyName: "test" }] }).lean();
  console.log("Test invoices after sync:", JSON.stringify(testInvoices, null, 2));

  await mongoose.disconnect();
}

run().catch(console.error);
