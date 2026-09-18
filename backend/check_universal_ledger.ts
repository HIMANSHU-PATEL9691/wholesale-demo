import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config({ path: "./.env" });

async function check() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/supplier-erp";
  await mongoose.connect(uri);
  const UniversalLedgerEntry = mongoose.model("UniversalLedgerEntry", new mongoose.Schema({}, { strict: false }));
  const InventoryMovement = mongoose.model("InventoryMovement", new mongoose.Schema({}, { strict: false }));
  const InventoryLot = mongoose.model("InventoryLot", new mongoose.Schema({}, { strict: false }));
  const Jobwork = mongoose.model("Jobwork", new mongoose.Schema({}, { strict: false }));

  console.log("=== UNIVERSAL LEDGER ENTRIES ===");
  const entries: any[] = await UniversalLedgerEntry.find({}).sort({ createdAt: 1 }).lean();
  for (const e of entries) {
    console.log(JSON.stringify({
      id: e._id,
      module: e.module,
      type: e.transactionType,
      refId: e.referenceId,
      refNum: e.referenceNumber,
      party: e.partyName,
      from: e.fromPartyName,
      to: e.toPartyName,
      inQty: e.inQuantity,
      outQty: e.outQuantity,
      inWt: e.inWeight,
      outWt: e.outWeight,
      debit: e.debitAmount,
      credit: e.creditAmount,
      desc: e.description || e.remarks,
      createdAt: e.createdAt,
    }, null, 2));
  }

  console.log("\n=== INVENTORY MOVEMENTS ===");
  const moves: any[] = await InventoryMovement.find({}).sort({ createdAt: 1 }).lean();
  for (const m of moves) {
    console.log(JSON.stringify({
      id: m._id,
      type: m.movementType,
      refId: m.referenceId,
      qty: m.quantity,
      grossWeight: m.grossWeight,
      remarks: m.remarks,
      createdAt: m.createdAt,
    }, null, 2));
  }

  console.log("\n=== INVENTORY LOTS ===");
  const lots: any[] = await InventoryLot.find({}).sort({ createdAt: 1 }).lean();
  for (const l of lots) {
    console.log(JSON.stringify({
      id: l._id,
      lot: l.lot,
      item: l.itemName,
      weight: l.weight,
      currentGrossWeight: l.currentGrossWeight,
      currentNetWeight: l.currentNetWeight,
      pieces: l.pieces,
      status: l.status,
    }, null, 2));
  }

  console.log("\n=== JOBWORKS ===");
  const jobs: any[] = await Jobwork.find({}).sort({ createdAt: 1 }).lean();
  for (const j of jobs) {
    console.log(JSON.stringify({
      id: j._id,
      jobNo: j.jobNo,
      status: j.status,
      pureGoldIssued: j.pureGoldIssued,
      fineGoldIssued: j.fineGoldIssued,
      fineGoldReturned: j.fineGoldReturned,
      sourceLotId: j.sourceLotId,
      savedLotId: j.savedLotId,
      stages: j.stages?.map((s: any) => ({
        stageNo: s.stageNo,
        stageName: s.stageName,
        karigarName: s.karigarName,
        recWt: s.receivedWeight,
        addWt: s.addedWeight,
        subWt: s.subtractedWeight,
        lossWt: s.lossWeight,
        fwdWt: s.forwardedWeight,
        tunch: s.tunch,
        fwdFine: s.fineGoldForwarded,
        khataImpact: s.khataImpact,
      })),
    }, null, 2));
  }

  process.exit(0);
}
check();
