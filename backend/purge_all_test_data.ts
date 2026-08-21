import mongoose from "mongoose";
import dotenv from "dotenv";
import Customer from "./src/models/Customer";
import Invoice from "./src/models/Invoice";
import PurchaseOrder from "./src/models/PurchaseOrder";
import InventoryLot from "./src/models/InventoryLot";
import StockMovement from "./src/models/StockMovement";
import StockLocation from "./src/models/StockLocation";
import StockTransfer from "./src/models/StockTransfer";
import StockAdjustment from "./src/models/StockAdjustment";
import InventoryAuditLog from "./src/models/InventoryAuditLog";
import LedgerEntry from "./src/models/LedgerEntry";
import Karigar from "./src/models/Karigar";
import Jobwork from "./src/models/Jobwork";

dotenv.config({ path: "./.env" });

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "";

async function purgeAllTestData() {
  console.log("Connecting to MongoDB Atlas:", uri);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log("Connected successfully!");

    // Purge Audit Logs, Movements, Transfers, Adjustments
    const auditRes = await InventoryAuditLog.deleteMany({});
    const movRes = await StockMovement.deleteMany({});
    const trfRes = await StockTransfer.deleteMany({});
    const adjRes = await StockAdjustment.deleteMany({});
    const lotRes = await InventoryLot.deleteMany({});
    const locRes = await StockLocation.deleteMany({});

    console.log(`[PURGE] Deleted ${auditRes.deletedCount} audit log entries.`);
    console.log(`[PURGE] Deleted ${movRes.deletedCount} stock movement entries.`);
    console.log(`[PURGE] Deleted ${trfRes.deletedCount} stock transfer entries.`);
    console.log(`[PURGE] Deleted ${adjRes.deletedCount} stock adjustment entries.`);
    console.log(`[PURGE] Deleted ${lotRes.deletedCount} inventory lot items.`);
    console.log(`[PURGE] Deleted ${locRes.deletedCount} location entries.`);

    // Re-create Clean Stock Locations (no dummy contacts)
    await StockLocation.create([
      { locationId: "MAIN_VAULT", name: "HQ Vault", type: "Warehouse", isDefault: true },
      { locationId: "SHOWROOM_01", name: "Main Showroom", type: "Showroom" },
      { locationId: "GODOWN_01", name: "Central Godown", type: "Godown" },
    ]);
    console.log("[PURGE] Created clean master locations (HQ Vault, Main Showroom, Central Godown).");

    // Check remaining database stats
    const liveLots = await InventoryLot.countDocuments();
    const liveAudit = await InventoryAuditLog.countDocuments();
    const liveMov = await StockMovement.countDocuments();
    const liveCust = await Customer.countDocuments();
    const liveInv = await Invoice.countDocuments();
    const livePO = await PurchaseOrder.countDocuments();

    console.log("\n=== DATABASE CLEANED AND LIVE STATE VERIFIED ===");
    console.log(`- Inventory Items: ${liveLots}`);
    console.log(`- Audit Log Entries: ${liveAudit}`);
    console.log(`- Stock Movements: ${liveMov}`);
    console.log(`- Customers: ${liveCust}`);
    console.log(`- Invoices: ${liveInv}`);
    console.log(`- Purchase Orders: ${livePO}`);

    process.exit(0);
  } catch (err) {
    console.error("Purge failed:", err);
    process.exit(1);
  }
}

purgeAllTestData();
