import dotenv from "dotenv";
dotenv.config();

import { connectDB } from "./src/config/db";
import PurchaseOrder from "./src/models/PurchaseOrder";
import { syncPurchaseOrderStockAndSupplier } from "./src/controllers/orderController";

async function main() {
  console.log("=== Syncing All Existing Purchase Orders to Inventory ===");
  await connectDB();

  const orders = await PurchaseOrder.find();
  console.log(`Found ${orders.length} Purchase Orders in DB.`);

  for (const order of orders) {
    console.log(`Syncing Purchase Order ${order.no}...`);
    await syncPurchaseOrderStockAndSupplier(order);
  }

  console.log("All Purchase Orders synced successfully to Inventory! ✅");
  process.exit(0);
}

main().catch((err) => {
  console.error("Error syncing purchase orders:", err);
  process.exit(1);
});
