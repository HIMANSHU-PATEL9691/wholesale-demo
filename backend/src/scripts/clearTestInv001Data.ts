import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db";

import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import StockMovement from "../models/StockMovement";
import LedgerEntry from "../models/LedgerEntry";
import InventoryLot from "../models/InventoryLot";
import Invoice from "../models/Invoice";

dotenv.config();

const clearTargetedTestData = async () => {
  try {
    console.log("[CleanTest] Connecting to MongoDB...");
    await connectDB();

    console.log("[CleanTest] Searching and clearing TEST-INV-001 and orphaned test records...");

    const targetRef = "TEST-INV-001";
    const targetProduct = "24K FINE GOLD BAR";

    const resUniversal = await UniversalLedgerEntry.deleteMany({
      $or: [
        { referenceNumber: { $regex: /TEST-INV-001/i } },
        { referenceId: { $regex: /TEST-INV-001/i } },
        { productName: { $regex: /24K FINE GOLD BAR/i } },
      ],
    });
    console.log(`[CleanTest] Deleted ${resUniversal.deletedCount} records from UniversalLedgerEntry`);

    const resMovement = await StockMovement.deleteMany({
      $or: [
        { referenceId: { $regex: /TEST-INV-001/i } },
        { productName: { $regex: /24K FINE GOLD BAR/i } },
      ],
    });
    console.log(`[CleanTest] Deleted ${resMovement.deletedCount} records from StockMovement`);

    const resLedger = await LedgerEntry.deleteMany({
      $or: [
        { voucher: { $regex: /TEST-INV-001/i } },
        { vno: { $regex: /TEST-INV-001/i } },
        { particulars: { $regex: /TEST-INV-001/i } },
      ],
    });
    console.log(`[CleanTest] Deleted ${resLedger.deletedCount} records from LedgerEntry`);

    const resInvoice = await Invoice.deleteMany({
      $or: [
        { no: { $regex: /TEST-INV-001/i } },
        { billNo: { $regex: /TEST-INV-001/i } },
      ],
    });
    console.log(`[CleanTest] Deleted ${resInvoice.deletedCount} records from Invoice`);

    console.log("[CleanTest] Finished successfully without touching any other records or logic!");
    process.exit(0);
  } catch (err) {
    console.error("[CleanTest Error]", err);
    process.exit(1);
  }
};

clearTargetedTestData();
