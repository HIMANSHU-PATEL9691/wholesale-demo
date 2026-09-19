import mongoose from "mongoose";
import dotenv from "dotenv";
import Invoice from "./src/models/Invoice";
import LedgerEntry from "./src/models/LedgerEntry";
import Customer from "./src/models/Customer";
import { recalculateCustomerTotals, syncCustomerInvoices } from "./src/controllers/customerController";

dotenv.config();

async function run() {
  try {
    await mongoose.connect(process.env.MONGODB_URI as string);
    console.log("Connected to MongoDB Atlas.");

    // 1. Normalize dates from DD/MM/YYYY to YYYY-MM-DD
    const invoices = await Invoice.find({ party: /Himanshu/i });
    for (const inv of invoices) {
      if (inv.date && inv.date.includes("/")) {
        const parts = inv.date.split("/");
        if (parts.length === 3) {
          const iso = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
          inv.date = iso;
          await inv.save();
          console.log(`Normalized invoice ${inv.no} date to ${iso}`);
        }
      }
    }

    const ledgers = await LedgerEntry.find({ party: /Himanshu/i });
    for (const l of ledgers) {
      if (l.date && l.date.includes("/")) {
        const parts = l.date.split("/");
        if (parts.length === 3) {
          const iso = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
          l.date = iso;
          await l.save();
          console.log(`Normalized ledger ${l.voucher || l.vno} date to ${iso}`);
        }
      }
    }

    // 2. Recalculate customer totals and sync invoices
    console.log("Running recalculateCustomerTotals & syncCustomerInvoices...");
    await recalculateCustomerTotals("Himanshu Patel");

    // 3. Inspect Invoices
    console.log("\n=== UPDATED INVOICES ===");
    const updatedInvs = await Invoice.find({ party: /Himanshu/i }).sort({ createdAt: 1 });
    for (const inv of updatedInvs) {
      console.log({
        no: inv.no,
        date: inv.date,
        total: inv.total,
        balanceDue: inv.balanceDue,
        cashAmount: inv.cashAmount,
        status: inv.status,
      });
    }

    // 4. Inspect Customer Profile
    const cust = await Customer.findOne({ name: /Himanshu/i });
    console.log("\n=== UPDATED CUSTOMER ===");
    console.log({
      name: cust?.name,
      outstanding: cust?.outstanding,
      goldBalance: cust?.goldBalance,
      totalSales: cust?.totalSales,
      totalJama: cust?.totalJama,
    });

    process.exit(0);
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
}

run();
