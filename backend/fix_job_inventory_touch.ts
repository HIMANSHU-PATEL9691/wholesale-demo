import mongoose from "mongoose";
import dotenv from "dotenv";
import InventoryLot from "./src/models/InventoryLot";
import Jobwork from "./src/models/Jobwork";

dotenv.config({ path: "./.env" });

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/supplier-erp";

async function fixJobInventoryTouch() {
  console.log("Connecting to MongoDB:", uri);
  await mongoose.connect(uri);

  const jobs = await Jobwork.find({});
  console.log(`Found ${jobs.length} jobwork records.`);

  for (const job of jobs) {
    if (job.targetPurity && (job.targetPurity.includes("99.9") || job.targetPurity.includes("99.5"))) {
      const targetTouch = job.targetPurity.includes("99.9") ? 99.9 : 99.5;
      
      // Find matching inventory lots created for this job
      const lots = await InventoryLot.find({
        $or: [
          { lot: new RegExp(job.jobNo, "i") },
          { barcode: new RegExp(job.jobNo, "i") },
          { sku: new RegExp(job.jobNo, "i") },
          { remark: new RegExp(job.jobNo, "i") },
        ]
      });

      for (const lot of lots) {
        const netWt = lot.currentNetWeight || lot.weight || lot.grossWeight || 55;
        const newFine = parseFloat(((netWt * targetTouch) / 100).toFixed(3));
        
        lot.tunch = targetTouch;
        lot.stamp = `${targetTouch}%`;
        lot.purity = `${targetTouch}%`;
        lot.goldFineWeight = newFine;
        await lot.save();
        console.log(`[SYNCED] Inventory Lot ${lot.lot} updated: Tunch=${targetTouch}%, Fine Gold=${newFine}g`);
      }
    }
  }

  await mongoose.disconnect();
  console.log("Done!");
}

fixJobInventoryTouch().catch(console.error);
