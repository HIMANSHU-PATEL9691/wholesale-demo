import mongoose from "mongoose";
import dotenv from "dotenv";
import Customer from "./src/models/Customer";
import Invoice from "./src/models/Invoice";
import LedgerEntry from "./src/models/LedgerEntry";

dotenv.config({ path: "./.env" });

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";

async function syncCustomers() {
  console.log("Connecting to:", uri);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log("Connected successfully!");

    const customers = await Customer.find();
    for (const cust of customers) {
      const activeInvoices = await Invoice.find({
        $or: [
          { party: cust.name },
          { partyName: cust.name }
        ]
      });

      const custMoneyEntries = await LedgerEntry.find({
        $or: [{ party: cust.name }, { account: cust.name }],
        voucherType: { $ne: "Gold Metal Ledger" }
      });

      let newOutstanding = 0;
      if (activeInvoices.length > 0) {
        newOutstanding = activeInvoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);
      } else if (custMoneyEntries.length > 0) {
        newOutstanding = Math.max(0, custMoneyEntries.reduce((sum, entry) => sum + Number(entry.debit || 0) - Number(entry.credit || 0), 0));
      }

      cust.outstanding = newOutstanding;
      await cust.save();
      console.log(`Synced customer "${cust.name}": outstanding set to ₹${newOutstanding}`);
    }

    process.exit(0);
  } catch (err) {
    console.error("Sync failed with error:", err);
    process.exit(1);
  }
}

syncCustomers();
