import mongoose from "mongoose";
import dotenv from "dotenv";
import KarigarMetalLedger from "./src/models/KarigarMetalLedger";
import Jobwork from "./src/models/Jobwork";
import KarigarVoucher from "./src/models/KarigarVoucher";
import { parsePurityValue } from "./src/utils/purityUtils";

dotenv.config({ path: "./.env" });

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/supplier-erp";

async function fixKarigarStockRegisterData() {
  console.log("Connecting to MongoDB:", uri);
  await mongoose.connect(uri);

  console.log("--- 1. Fixing KarigarMetalLedger records ---");
  const ledgers = await KarigarMetalLedger.find({});
  console.log(`Found ${ledgers.length} KarigarMetalLedger records.`);

  let updatedLedgers = 0;
  for (const m of ledgers) {
    let changed = false;

    // Fix direction for handovers
    if (m.transactionType === "HANDOVER_TO_KARIGAR" && m.direction !== "DEBIT") {
      m.direction = "DEBIT";
      changed = true;
    }
    if (m.transactionType === "HANDOVER_FROM_KARIGAR" && m.direction !== "CREDIT") {
      m.direction = "CREDIT";
      changed = true;
    }

    // Fix tunch if it was saved as 22, 24, 18, 14, 0 or missing
    const resolvedTunch = parsePurityValue(m.tunch || m.description, m.description);
    if (m.tunch !== resolvedTunch) {
      m.tunch = resolvedTunch;
      changed = true;
    }

    // Recalculate fineWeight if grossWeight exists and fineWeight is 0 or incorrect (e.g. calculated at 22%)
    if (m.grossWeight > 0 && resolvedTunch > 0) {
      const correctFine = parseFloat(((m.grossWeight * resolvedTunch) / 100).toFixed(3));
      if (Math.abs(m.fineWeight - correctFine) > 0.005) {
        m.fineWeight = correctFine;
        changed = true;
      }
    }

    if (changed) {
      await m.save();
      updatedLedgers++;
      console.log(`[UPDATED LEDGER] ${m.voucherNo} (${m.karigarName}): Tunch=${m.tunch}%, GrWt=${m.grossWeight}g, Fine=${m.fineWeight}g, Direction=${m.direction}`);
    }
  }

  console.log(`--- 2. Fixing Jobwork touchPurity & stages ---`);
  const jobs = await Jobwork.find({});
  console.log(`Found ${jobs.length} Jobwork records.`);

  let updatedJobs = 0;
  for (const job of jobs) {
    let changed = false;
    const resolvedTunch = parsePurityValue(job.touchPurity || job.targetPurity, job.itemName);

    if (job.touchPurity !== resolvedTunch) {
      job.touchPurity = resolvedTunch;
      changed = true;
    }

    if (job.stages && job.stages.length > 0) {
      for (const stg of job.stages) {
        const stgTunch = parsePurityValue(stg.tunch || resolvedTunch, job.itemName);
        if (stg.tunch !== stgTunch) {
          stg.tunch = stgTunch;
          changed = true;
        }
        if (stg.forwardedWeight > 0 && stgTunch > 0) {
          const correctFine = parseFloat(((stg.forwardedWeight * stgTunch) / 100).toFixed(3));
          if (Math.abs((stg.fineGoldForwarded || 0) - correctFine) > 0.005) {
            stg.fineGoldForwarded = correctFine;
            changed = true;
          }
        }
      }
    }

    if (changed) {
      await job.save();
      updatedJobs++;
      console.log(`[UPDATED JOB] #${job.jobNo}: TouchPurity=${job.touchPurity}%`);
    }
  }

  console.log(`Summary: Updated ${updatedLedgers} ledger entries and ${updatedJobs} jobwork records.`);
  await mongoose.disconnect();
  console.log("Database Sync Completed Successfully!");
}

fixKarigarStockRegisterData().catch(console.error);
