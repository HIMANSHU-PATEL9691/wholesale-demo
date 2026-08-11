import mongoose from "mongoose";
import dotenv from "dotenv";
import Customer from "./src/models/Customer";
import Invoice from "./src/models/Invoice";

dotenv.config({ path: "./.env" });

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";

async function test() {
  console.log("Connecting to:", uri);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log("Connected successfully!");
    
    console.log("Testing Customer.find().sort({ createdAt: -1 })...");
    try {
      const customers = await Customer.find().sort({ createdAt: -1 }).lean();
      console.log("Customers count:", customers.length);
    } catch (e) {
      console.error("Customer createdAt sort failed:", e);
    }

    console.log("Testing Invoice.find().sort({ createdAt: -1 })...");
    try {
      const invoices = await Invoice.find().sort({ createdAt: -1 }).lean();
      console.log("Invoices count:", invoices.length);
    } catch (e) {
      console.error("Invoice createdAt sort failed:", e);
    }

    process.exit(0);
  } catch (err) {
    console.error("Test failed with error:", err);
    process.exit(1);
  }
}

test();
