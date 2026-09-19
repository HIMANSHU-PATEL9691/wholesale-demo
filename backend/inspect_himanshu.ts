import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(__dirname, ".env") });

async function check() {
  await mongoose.connect(process.env.MONGODB_URI as string);
  const db = mongoose.connection.db;
  if (!db) return;

  const invs = await db.collection("invoices").find({ party: /Himanshu/i }).toArray();
  console.log("=== INVOICES FOR HIMANSHU PATEL ===");
  console.log(JSON.stringify(invs, null, 2));

  const ledgers = await db.collection("ledgerentries").find({ party: /Himanshu/i }).sort({ createdAt: 1 }).toArray();
  console.log("\n=== LEDGER ENTRIES FOR HIMANSHU PATEL ===");
  console.log(JSON.stringify(ledgers, null, 2));

  const customer = await db.collection("customers").findOne({ name: /Himanshu/i });
  console.log("\n=== CUSTOMER HIMANSHU PATEL ===");
  console.log(JSON.stringify(customer, null, 2));

  process.exit(0);
}
check();
