import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import LedgerEntry from "./src/models/LedgerEntry";
import Customer from "./src/models/Customer";
import Invoice from "./src/models/Invoice";
import { recalculateCustomerTotals } from "./src/controllers/customerController";

async function backfill() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/supplier-erp";
  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected!");

  // Find all invoices
  const invoices = await Invoice.find().lean();
  console.log(`Found ${invoices.length} invoices to audit`);

  for (const inv of invoices) {
    const invNo = inv.no || inv.billNo;
    const partyName = inv.party || inv.partyName;
    console.log(`Checking Invoice #${invNo} for party: ${partyName}`);

    // Compute fine gold from line items
    let totalFine = 0;
    let totalGross = 0;
    if (inv.items && Array.isArray(inv.items)) {
      for (const it of inv.items) {
        const net = Number(it.netWt || 0);
        const tch = Number(it.touch || 91.6);
        const fine = Number(it.fineGold) || Math.round((net * tch) / 100 * 1000) / 1000;
        totalFine += fine;
        totalGross += Number(it.grossWeight || it.netWt || 0);
      }
    }
    totalFine = Math.round(totalFine * 1000) / 1000;
    totalGross = Math.round(totalGross * 1000) / 1000;

    console.log(`Invoice #${invNo} has Gross: ${totalGross}g, Fine Gold: ${totalFine}g`);

    // Find corresponding LedgerEntry
    const ledgerEntry = await LedgerEntry.findOne({
      $or: [
        { voucher: invNo },
        { vno: invNo },
        { voucher: { $regex: new RegExp(`^${invNo}$`, "i") } },
      ],
    });

    if (ledgerEntry) {
      console.log(`Updating LedgerEntry #${ledgerEntry.voucher}: goldDebit -> ${totalFine}g`);
      ledgerEntry.goldDebit = totalFine;
      ledgerEntry.grossWeight = totalGross;
      ledgerEntry.fineWeight = totalFine;
      ledgerEntry.metalType = "Gold";
      ledgerEntry.voucherType = "Sales Invoice";
      ledgerEntry.particulars = `Wholesale Sales Bill ${invNo} generated for ${partyName} (${totalGross}g Gross, ${totalFine}g Fine Gold)`;
      await ledgerEntry.save();
    } else {
      console.log(`Creating missing LedgerEntry for ${invNo}`);
      await LedgerEntry.create({
        voucher: invNo,
        vno: invNo,
        date: inv.date || new Date().toISOString().split("T")[0],
        party: partyName,
        account: partyName,
        particulars: `Wholesale Sales Bill ${invNo} generated for ${partyName} (${totalGross}g Gross, ${totalFine}g Fine Gold)`,
        debit: Number(inv.total || 0),
        credit: Number(inv.cashAmount || 0) + Number(inv.onlineAmount || 0),
        balance: Number(inv.balanceDue !== undefined ? inv.balanceDue : inv.total || 0),
        goldDebit: totalFine,
        goldCredit: 0,
        fineWeight: totalFine,
        grossWeight: totalGross,
        metalType: "Gold",
        voucherType: "Sales Invoice",
      });
    }

    // Recalculate customer totals
    if (partyName) {
      console.log(`Recalculating totals for ${partyName}...`);
      const totals = await recalculateCustomerTotals(partyName);
      console.log(`Updated totals for ${partyName}:`, totals);
    }
  }

  // Print customer records
  const custs = await Customer.find().lean();
  console.log("Current Customers after recalculation:");
  for (const c of custs) {
    console.log(`Customer: ${c.name} | Cash Outstanding: ₹${c.outstanding} | Gold Balance: ${c.goldBalance}g`);
  }

  process.exit(0);
}

backfill().catch((err) => {
  console.error("Backfill failed:", err);
  process.exit(1);
});
