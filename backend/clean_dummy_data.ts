import mongoose from "mongoose";
import dotenv from "dotenv";
import Customer from "./src/models/Customer";
import Invoice from "./src/models/Invoice";
import PurchaseOrder from "./src/models/PurchaseOrder";
import InventoryLot from "./src/models/InventoryLot";
import StockMovement from "./src/models/StockMovement";
import StockTransfer from "./src/models/StockTransfer";
import StockAdjustment from "./src/models/StockAdjustment";
import LedgerEntry from "./src/models/LedgerEntry";
import Karigar from "./src/models/Karigar";
import Jobwork from "./src/models/Jobwork";
import Notification from "./src/models/Notification";

dotenv.config({ path: "./.env" });

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";

async function cleanDummyData() {
  console.log("Connecting to MongoDB Atlas:", uri);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log("Connected successfully!");

    // Delete test / sample dummy entries
    const testFilter = {
      $or: [
        { lot: { $regex: /^TEST-/i } },
        { sku: { $regex: /^TEST-/i } },
        { barcode: { $regex: /^TEST-/i } },
        { itemName: { $regex: /^Test /i } },
        { supplier: { $regex: /^Test /i } },
      ],
    };

    const deletedLots = await InventoryLot.deleteMany(testFilter);
    const deletedMovements = await StockMovement.deleteMany({
      $or: [
        { productId: { $regex: /^TEST-/i } },
        { sku: { $regex: /^TEST-/i } },
        { remarks: { $regex: /^Test /i } },
        { tenantId: { $regex: /^test-tenant/i } },
      ],
    });
    const deletedTransfers = await StockTransfer.deleteMany({
      $or: [{ tenantId: { $regex: /^test-tenant/i } }, { remarks: { $regex: /^Test /i } }],
    });
    const deletedAdjustments = await StockAdjustment.deleteMany({
      $or: [{ tenantId: { $regex: /^test-tenant/i } }, { remarks: { $regex: /^Test /i } }],
    });

    console.log(`[CLEANUP] Deleted ${deletedLots.deletedCount} test inventory lots`);
    console.log(`[CLEANUP] Deleted ${deletedMovements.deletedCount} test stock movements`);
    console.log(`[CLEANUP] Deleted ${deletedTransfers.deletedCount} test stock transfers`);
    console.log(`[CLEANUP] Deleted ${deletedAdjustments.deletedCount} test stock adjustments`);

    // Fetch Live Database Counts
    const liveLots = await InventoryLot.countDocuments();
    const liveMovements = await StockMovement.countDocuments();
    const liveInvoices = await Invoice.countDocuments();
    const liveOrders = await PurchaseOrder.countDocuments();
    const liveCustomers = await Customer.countDocuments();
    const liveKarigars = await Karigar.countDocuments();
    const liveJobworks = await Jobwork.countDocuments();
    const liveLedger = await LedgerEntry.countDocuments();

    console.log("\n=== CURRENT LIVE DATABASE COUNTS ===");
    console.log(`- Customers: ${liveCustomers}`);
    console.log(`- Inventory Items: ${liveLots}`);
    console.log(`- Stock Movements: ${liveMovements}`);
    console.log(`- Sales Invoices: ${liveInvoices}`);
    console.log(`- Purchase Orders: ${liveOrders}`);
    console.log(`- Karigars: ${liveKarigars}`);
    console.log(`- Jobworks: ${liveJobworks}`);
    console.log(`- Ledger Entries: ${liveLedger}`);

    process.exit(0);
  } catch (err) {
    console.error("Cleanup failed:", err);
    process.exit(1);
  }
}

cleanDummyData();
