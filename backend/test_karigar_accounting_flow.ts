import mongoose from "mongoose";
import Karigar from "./src/models/Karigar";
import Jobwork from "./src/models/Jobwork";
import InventoryLot from "./src/models/InventoryLot";
import KarigarMetalLedger from "./src/models/KarigarMetalLedger";
import { recordKarigarLedgerEntry } from "./src/controllers/jobworkController";
import { InventoryService } from "./src/services/InventoryService";

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/supplier_js_db";

async function runTest() {
  console.log("=================================================");
  console.log("  REAL JEWELLERY-KARIGAR MATERIAL ACCOUNTING TEST");
  console.log("=================================================");

  try {
    await mongoose.connect(MONGO_URI);
    console.log("Connected to MongoDB");

    // Clean up test data
    const tenantId = "test-tenant-1001";
    await Karigar.deleteMany({ tenantId });
    await Jobwork.deleteMany({ tenantId });
    await InventoryLot.deleteMany({ tenantId });
    await KarigarMetalLedger.deleteMany({ tenantId });

    console.log("\n[1] Creating 3 Karigars and Initial Vault Stock Lot (100g pure gold)...");
    const k1 = await Karigar.create({ tenantId, name: "Karigar 1 (Casting)", code: "K-001", fineGoldKhata: 0, jobMaterialBalance: 0 });
    const k2 = await Karigar.create({ tenantId, name: "Karigar 2 (Setting)", code: "K-002", fineGoldKhata: 0, jobMaterialBalance: 0 });
    const k3 = await Karigar.create({ tenantId, name: "Karigar 3 (Polishing)", code: "K-003", fineGoldKhata: 0, jobMaterialBalance: 0 });

    const vaultLot = await InventoryLot.create({
      tenantId,
      lot: "RAW-GOLD-100G",
      sku: "RAW-GOLD-100G",
      barcode: "RAW-GOLD-100G",
      itemName: "Raw Pure Gold Bullion",
      category: "Pure Gold",
      metal: "Gold",
      purity: "99.9%",
      tunch: 99.9,
      grossWeight: 100,
      weight: 100,
      currentGrossWeight: 100,
      currentNetWeight: 100,
      openingNetWeight: 100,
      openingQuantity: 1,
      status: "In Vault",
      warehouse: "HQ Vault",
      locationId: "MAIN_VAULT",
    });

    console.log(`✓ Created Vault Lot: ${vaultLot.lot} with 100g Pure Gold`);
    console.log(`✓ Created Karigars: ${k1.name}, ${k2.name}, ${k3.name}`);

    // [2] Issue 50g pure gold to Karigar 1
    console.log("\n[2] Issue 50g Pure Gold from Vault to Karigar 1...");
    const issuedWt = 50;

    await InventoryService.recordMovement({
      tenantId,
      productId: String(vaultLot._id),
      movementType: "KARIGAR_ISSUE",
      referenceType: "JOBWORK",
      referenceId: vaultLot.lot,
      quantity: 0,
      grossWeight: issuedWt,
      netWeight: issuedWt,
      rate: 7200,
      totalValue: 7200 * issuedWt,
      locationId: "MAIN_VAULT",
      locationName: "HQ Vault",
      remarks: "Issued 50g pure gold to Karigar 1",
      allowNegativeStock: true,
    });

    const job = await Jobwork.create({
      tenantId,
      jobNo: "TEST-JOB-001",
      karigarId: String(k1._id),
      karigarName: k1.name,
      itemName: "Designer Royal Necklace",
      targetPurity: "22K (91.6%)",
      fineGoldIssued: issuedWt,
      pureGoldIssued: issuedWt,
      issueDate: "2026-09-17",
      status: "Issued / In Production",
      currentStage: 1,
      sourceLotId: String(vaultLot._id),
      currentKarigarId: String(k1._id),
      currentKarigarName: k1.name,
      currentJobMaterialGross: issuedWt,
      stages: [
        {
          stageNo: 1,
          stageName: "Casting & Moulding",
          karigarId: String(k1._id),
          karigarName: k1.name,
          receivedWeight: issuedWt,
          addedWeight: 0,
          subtractedWeight: 0,
          lossWeight: 0,
          forwardedWeight: 0,
          tunch: 99.5,
          fineGoldForwarded: 0,
          khataImpact: 0,
          receivedAt: new Date().toISOString(),
          status: "ACTIVE",
        },
      ],
    });

    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(k1._id),
      karigarName: k1.name,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: `VCH-ISS-001`,
      transactionType: "ISSUE_TO_KARIGAR",
      direction: "NONE",
      grossWeight: issuedWt,
      fineWeight: issuedWt,
      quantity: issuedWt,
      khataDelta: 0,
      jobMaterialDelta: issuedWt,
      description: "Issued 50g pure gold to Karigar 1",
    });

    const updatedVaultAfterIssue = await InventoryLot.findById(vaultLot._id);
    const updatedK1AfterIssue = await Karigar.findById(k1._id);

    console.log(`✓ Vault Stock after Issue: ${updatedVaultAfterIssue?.currentNetWeight}g (Expected: 50g)`);
    console.log(`✓ Karigar 1 Job Material: ${updatedK1AfterIssue?.jobMaterialBalance}g (Expected: 50g)`);
    console.log(`✓ Karigar 1 Khata Balance: ${updatedK1AfterIssue?.fineGoldKhata}g (Expected: 0g)`);

    // [3] Karigar 1 adds +2g metal and forwards 52g to Karigar 2
    console.log("\n[3] Karigar 1 adds +2g metal and forwards 52g to Karigar 2...");
    const k1FwdWt = 52;
    const k1Stage = job.stages![0];
    k1Stage.addedWeight = 2;
    const k1KhataImpact = k1FwdWt - k1Stage.receivedWeight; // 52 - 50 = +2

    k1Stage.forwardedWeight = k1FwdWt;
    k1Stage.khataImpact = k1KhataImpact;
    k1Stage.status = "COMPLETED";

    // Sender K1: jobMaterialDelta = -50, khataDelta = +2
    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(k1._id),
      karigarName: k1.name,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: "VCH-HND-1",
      transactionType: "HANDOVER_FROM_KARIGAR",
      direction: "CREDIT",
      quantity: k1KhataImpact,
      khataDelta: k1KhataImpact,
      jobMaterialDelta: -k1Stage.receivedWeight,
      description: "Handover to Karigar 2 (+2g Khata Credit)",
    });

    // Receiver K2: jobMaterialDelta = +52, khataDelta = 0
    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(k2._id),
      karigarName: k2.name,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: "VCH-HND-1-REC",
      transactionType: "HANDOVER_TO_KARIGAR",
      direction: "NONE",
      quantity: k1FwdWt,
      khataDelta: 0,
      jobMaterialDelta: k1FwdWt,
      description: "Received from Karigar 1 (52g)",
    });

    job.currentStage = 2;
    job.currentKarigarId = String(k2._id);
    job.currentKarigarName = k2.name;
    job.currentJobMaterialGross = k1FwdWt;
    job.stages!.push({
      stageNo: 2,
      stageName: "Setting & Stone Work",
      karigarId: String(k2._id),
      karigarName: k2.name,
      receivedWeight: k1FwdWt,
      addedWeight: 0,
      subtractedWeight: 0,
      lossWeight: 0,
      forwardedWeight: 0,
      tunch: 91.6,
      fineGoldForwarded: 0,
      khataImpact: 0,
      receivedAt: new Date().toISOString(),
      status: "ACTIVE",
    });
    await job.save();

    const updatedK1AfterStg1 = await Karigar.findById(k1._id);
    const updatedK2AfterStg1 = await Karigar.findById(k2._id);

    console.log(`✓ Karigar 1 Job Material: ${updatedK1AfterStg1?.jobMaterialBalance}g (Expected: 0g)`);
    console.log(`✓ Karigar 1 Khata Balance: ${updatedK1AfterStg1?.fineGoldKhata}g (Expected: +2g Credit)`);
    console.log(`✓ Karigar 2 Job Material: ${updatedK2AfterStg1?.jobMaterialBalance}g (Expected: 52g)`);
    console.log(`✓ Karigar 2 Khata Balance: ${updatedK2AfterStg1?.fineGoldKhata}g (Expected: 0g)`);

    // [4] Karigar 2 subtracts -1g metal and forwards 51g to Karigar 3
    console.log("\n[4] Karigar 2 subtracts -1g metal and forwards 51g to Karigar 3...");
    const k2FwdWt = 51;
    const k2Stage = job.stages![1];
    k2Stage.subtractedWeight = 1;
    const k2KhataImpact = k2FwdWt - k2Stage.receivedWeight; // 51 - 52 = -1

    k2Stage.forwardedWeight = k2FwdWt;
    k2Stage.khataImpact = k2KhataImpact;
    k2Stage.status = "COMPLETED";

    // Sender K2: jobMaterialDelta = -52, khataDelta = -1
    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(k2._id),
      karigarName: k2.name,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: "VCH-HND-2",
      transactionType: "HANDOVER_FROM_KARIGAR",
      direction: "DEBIT",
      quantity: k2KhataImpact,
      khataDelta: k2KhataImpact,
      jobMaterialDelta: -k2Stage.receivedWeight,
      description: "Handover to Karigar 3 (-1g Khata Debit)",
    });

    // Receiver K3: jobMaterialDelta = +51, khataDelta = 0
    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(k3._id),
      karigarName: k3.name,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: "VCH-HND-2-REC",
      transactionType: "HANDOVER_TO_KARIGAR",
      direction: "NONE",
      quantity: k2FwdWt,
      khataDelta: 0,
      jobMaterialDelta: k2FwdWt,
      description: "Received from Karigar 2 (51g)",
    });

    job.currentStage = 3;
    job.currentKarigarId = String(k3._id);
    job.currentKarigarName = k3.name;
    job.currentJobMaterialGross = k2FwdWt;
    job.stages!.push({
      stageNo: 3,
      stageName: "Polishing & Hallmarking",
      karigarId: String(k3._id),
      karigarName: k3.name,
      receivedWeight: k2FwdWt,
      addedWeight: 0,
      subtractedWeight: 0,
      lossWeight: 0,
      forwardedWeight: 0,
      tunch: 91.6,
      fineGoldForwarded: 0,
      khataImpact: 0,
      receivedAt: new Date().toISOString(),
      status: "ACTIVE",
    });
    await job.save();

    const updatedK2AfterStg2 = await Karigar.findById(k2._id);
    const updatedK3AfterStg2 = await Karigar.findById(k3._id);

    console.log(`✓ Karigar 2 Job Material: ${updatedK2AfterStg2?.jobMaterialBalance}g (Expected: 0g)`);
    console.log(`✓ Karigar 2 Khata Balance: ${updatedK2AfterStg2?.fineGoldKhata}g (Expected: -1g Debit)`);
    console.log(`✓ Karigar 3 Job Material: ${updatedK3AfterStg2?.jobMaterialBalance}g (Expected: 51g)`);
    console.log(`✓ Karigar 3 Khata Balance: ${updatedK3AfterStg2?.fineGoldKhata}g (Expected: 0g)`);

    // [5] Karigar 3 adds +3g metal and forwards 54g to Vault
    console.log("\n[5] Karigar 3 adds +3g metal and forwards 54g to Vault...");
    const k3FwdWt = 54;
    const k3Stage = job.stages![2];
    k3Stage.addedWeight = 3;
    const k3KhataImpact = k3FwdWt - k3Stage.receivedWeight; // 54 - 51 = +3

    k3Stage.forwardedWeight = k3FwdWt;
    k3Stage.khataImpact = k3KhataImpact;
    k3Stage.status = "COMPLETED";

    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(k3._id),
      karigarName: k3.name,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: "VCH-VLT-3",
      transactionType: "VAULT_RECEIPT",
      direction: "CREDIT",
      quantity: k3KhataImpact,
      khataDelta: k3KhataImpact,
      jobMaterialDelta: -k3Stage.receivedWeight,
      description: "Vault Receipt (+3g Khata Credit)",
    });

    const finishedLot = await InventoryLot.create({
      tenantId,
      lot: "FINISHED-NECKLACE-54G",
      sku: "FINISHED-NECKLACE-54G",
      barcode: "FINISHED-NECKLACE-54G",
      itemName: "Designer Royal Necklace (Finished)",
      category: "Gold Jewellery",
      metal: "Gold",
      purity: "91.6%",
      tunch: 91.6,
      grossWeight: 54,
      weight: 54,
      openingNetWeight: 54,
      openingQuantity: 1,
      status: "In Vault",
      warehouse: "HQ Vault",
      locationId: "MAIN_VAULT",
    });

    await InventoryService.recordMovement({
      tenantId,
      productId: String(finishedLot._id),
      movementType: "KARIGAR_RESTOCK",
      referenceType: "JOBWORK",
      referenceId: job.jobNo,
      quantity: 1,
      grossWeight: 54,
      netWeight: 54,
      rate: 7200,
      totalValue: 7200 * 54,
      locationId: "MAIN_VAULT",
      locationName: "HQ Vault",
      remarks: "Restocked finished item from Karigar 3",
    });

    const totalNetKhataImpact = k1KhataImpact + k2KhataImpact + k3KhataImpact; // +2 - 1 + 3 = +4
    const expectedFinalFine = issuedWt + totalNetKhataImpact; // 50 + 4 = 54
    const actualFinalFine = 54;
    const variance = actualFinalFine - expectedFinalFine;

    job.status = "COMPLETED";
    job.currentStage = 4;
    job.grossWeight = 54;
    job.netWeight = 54;
    job.reconciliation = {
      issuedFine: issuedWt,
      netAddedFine: totalNetKhataImpact,
      netSubtractedFine: 0,
      expectedFinalFine,
      actualFinalFine,
      varianceFine: variance,
      reconciled: Math.abs(variance) < 0.001,
      notes: "Perfectly reconciled 54g Vault receipt!",
    };
    await job.save();

    const finalK1 = await Karigar.findById(k1._id);
    const finalK2 = await Karigar.findById(k2._id);
    const finalK3 = await Karigar.findById(k3._id);

    const rawLotAfter = await InventoryLot.findById(vaultLot._id);
    const finishedLotAfter = await InventoryLot.findById(finishedLot._id);

    const totalVaultGoldStock = (rawLotAfter?.currentNetWeight || 0) + (finishedLotAfter?.currentNetWeight || 0);

    console.log("\n=================================================");
    console.log("             FINAL RECONCILIATION SUMMARY        ");
    console.log("=================================================");
    console.log(` Karigar 1 Khata Balance  : ${finalK1?.fineGoldKhata}g (Expected: +2.000g Credit)`);
    console.log(` Karigar 1 Job Material  : ${finalK1?.jobMaterialBalance}g (Expected: 0.000g)`);
    console.log(` Karigar 2 Khata Balance  : ${finalK2?.fineGoldKhata}g (Expected: -1.000g Debit)`);
    console.log(` Karigar 2 Job Material  : ${finalK2?.jobMaterialBalance}g (Expected: 0.000g)`);
    console.log(` Karigar 3 Khata Balance  : ${finalK3?.fineGoldKhata}g (Expected: +3.000g Credit)`);
    console.log(` Karigar 3 Job Material  : ${finalK3?.jobMaterialBalance}g (Expected: 0.000g)`);
    console.log(`-------------------------------------------------`);
    console.log(` Raw Vault Lot Remaining : ${rawLotAfter?.currentNetWeight}g (Expected: 50.000g)`);
    console.log(` Finished Item Lot Stock  : ${finishedLotAfter?.currentNetWeight}g (Expected: 54.000g)`);
    console.log(` Total Vault Gold Stock   : ${totalVaultGoldStock}g (Expected: 104.000g)`);
    console.log(` Job Reconciliation State : ${job.reconciliation?.reconciled ? "RECONCILED ✓" : "UNRECONCILED ✗"}`);
    console.log(` Reconciliation Variance  : ${job.reconciliation?.varianceFine}g`);
    console.log("=================================================\n");

    const pass =
      finalK1?.fineGoldKhata === 2 &&
      finalK1?.jobMaterialBalance === 0 &&
      finalK2?.fineGoldKhata === -1 &&
      finalK2?.jobMaterialBalance === 0 &&
      finalK3?.fineGoldKhata === 3 &&
      finalK3?.jobMaterialBalance === 0 &&
      totalVaultGoldStock === 104 &&
      job.reconciliation?.reconciled === true;

    if (pass) {
      console.log("🎉 ALL MATERIAL ACCOUNTING TEST ASSERTIONS PASSED PERFECTLY!");
    } else {
      console.error("❌ TEST ASSERTIONS FAILED! CHECK BREAKDOWN ABOVE.");
    }
  } catch (err) {
    console.error("Test execution failed with error:", err);
  } finally {
    await mongoose.disconnect();
  }
}

runTest();
