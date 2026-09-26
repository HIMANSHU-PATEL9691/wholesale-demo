import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db";

import Customer from "../models/Customer";
import Supplier from "../models/Supplier";
import Karigar from "../models/Karigar";
import Invoice from "../models/Invoice";
import PurchaseOrder from "../models/PurchaseOrder";
import InventoryLot from "../models/InventoryLot";
import Jobwork from "../models/Jobwork";
import LedgerEntry from "../models/LedgerEntry";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import KarigarVoucher from "../models/KarigarVoucher";
import KarigarMetalLedger from "../models/KarigarMetalLedger";
import StockAdjustment from "../models/StockAdjustment";
import StockMovement from "../models/StockMovement";
import StockTransfer from "../models/StockTransfer";
import Notification from "../models/Notification";
import AuditLog from "../models/AuditLog";

dotenv.config();

const clearAllData = async () => {
  try {
    console.log("[ClearData Script] Connecting to MongoDB Atlas...");
    await connectDB();

    console.log("[ClearData Script] Deleting all dummy transactions, invoices, ledgers, inventory, and masters...");

    const results = await Promise.all([
      Invoice.deleteMany({}),
      PurchaseOrder.deleteMany({}),
      LedgerEntry.deleteMany({}),
      UniversalLedgerEntry.deleteMany({}),
      InventoryLot.deleteMany({}),
      Jobwork.deleteMany({}),
      KarigarVoucher.deleteMany({}),
      KarigarMetalLedger.deleteMany({}),
      StockAdjustment.deleteMany({}),
      StockMovement.deleteMany({}),
      StockTransfer.deleteMany({}),
      Notification.deleteMany({}),
      AuditLog.deleteMany({}),
      Customer.deleteMany({}),
      Supplier.deleteMany({}),
      Karigar.deleteMany({}),
    ]);

    console.log("[ClearData Script] Successfully cleared all collections from MongoDB Atlas!");
    process.exit(0);
  } catch (error) {
    console.error("[ClearData Script] Error clearing database:", error);
    process.exit(1);
  }
};

clearAllData();
