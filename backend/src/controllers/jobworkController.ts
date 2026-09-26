import { Request, Response } from "express";
import Jobwork, { IJobStage } from "../models/Jobwork";
import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import InventoryLot from "../models/InventoryLot";
import KarigarMetalLedger from "../models/KarigarMetalLedger";
import StockMovement from "../models/StockMovement";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import KarigarVoucher from "../models/KarigarVoucher";
import { InventoryService } from "../services/InventoryService";
import { parsePurityValue } from "../utils/purityUtils";
import { LedgerService } from "../services/LedgerService";


export async function recordKarigarLedgerEntry(params: {
  tenantId?: string;
  karigarId: string;
  karigarName: string;
  jobId?: string;
  jobNumber?: string;
  voucherNo: string;
  transactionType:
    | "OPENING_BALANCE"
    | "ISSUE_TO_KARIGAR"
    | "HANDOVER_FROM_KARIGAR"
    | "HANDOVER_TO_KARIGAR"
    | "METAL_ADDED"
    | "METAL_SUBTRACTED"
    | "VAULT_RECEIPT"
    | "METAL_SETTLEMENT"
    | "ADJUSTMENT"
    | "REVERSAL";
  direction: "CREDIT" | "DEBIT" | "NONE";
  metalType?: "Gold" | "Silver" | "Platinum" | "Diamond" | "Cash";
  grossWeight?: number;
  fineWeight?: number;
  tunch?: number;
  quantity: number;
  khataDelta: number;
  jobMaterialDelta: number;
  description: string;
  createdBy?: string;
}) {
  const kIdStr = String(params.karigarId || "").trim();
  const kNameStr = String(params.karigarName || "").trim();

  let karigar = null;
  if (kIdStr.match(/^[0-9a-fA-F]{24}$/)) {
    karigar = await Karigar.findById(kIdStr);
  }
  if (!karigar && kIdStr) {
    karigar = await Karigar.findOne({ $or: [{ code: kIdStr }, { name: kIdStr }] });
  }
  if (!karigar && kNameStr) {
    karigar = await Karigar.findOne({ name: kNameStr });
  }

  if (!karigar) {
    console.warn(`[recordKarigarLedgerEntry Warning] Karigar profile not found for ID "${kIdStr}" / Name "${kNameStr}". Skipping ledger update.`);
    return null;
  }


  const prevKhata = karigar.fineGoldKhata || 0;
  const prevJobMat = karigar.jobMaterialBalance || 0;

  const newKhata = parseFloat((prevKhata + params.khataDelta).toFixed(3));
  const newJobMat = parseFloat(Math.max(0, prevJobMat + params.jobMaterialDelta).toFixed(3));

  const fWeight = params.fineWeight || 0;
  if (params.direction === "DEBIT" && fWeight > 0) {
    karigar.goldIssued = parseFloat(((karigar.goldIssued || 0) + fWeight).toFixed(3));
  } else if (params.direction === "CREDIT" && fWeight > 0) {
    karigar.goldReturned = parseFloat(((karigar.goldReturned || 0) + fWeight).toFixed(3));
  }

  karigar.fineGoldKhata = newKhata;
  karigar.jobMaterialBalance = newJobMat;
  karigar.fineGoldBalance = newKhata;
  await karigar.save();

  const ledgerDoc = await KarigarMetalLedger.create({
    tenantId: params.tenantId || karigar.tenantId || "default-tenant",
    karigarId: String(karigar._id),
    karigarName: karigar.name,
    jobId: params.jobId || "",
    jobNumber: params.jobNumber || "",
    voucherNo: params.voucherNo,
    transactionType: params.transactionType,
    direction: params.direction,
    metalType: params.metalType || "Gold",
    grossWeight: params.grossWeight || 0,
    fineWeight: params.fineWeight || 0,
    tunch: params.tunch || 99.9,
    quantity: params.quantity,
    previousKhataBalance: prevKhata,
    khataBalanceAfter: newKhata,
    previousJobMaterialBalance: prevJobMat,
    jobMaterialBalanceAfter: newJobMat,
    description: params.description,
    createdBy: params.createdBy || "System Admin",
  });

  try {
    const isDebit = params.direction === "DEBIT";
    const fWt = params.fineWeight || 0;
    const gWt = params.grossWeight || 0;

    await LedgerService.recordTransaction({
      tenantId: params.tenantId || karigar.tenantId || "default-tenant",
      module: "KARIGAR",
      subModule: params.transactionType,
      transactionType: params.transactionType,
      referenceType: "JOBWORK",
      referenceId: params.jobId || params.voucherNo,
      referenceNumber: params.jobNumber || params.voucherNo,
      partyType: "Karigar",
      partyId: String(karigar._id),
      partyName: karigar.name,
      grossWeight: gWt,
      netWeight: gWt,
      purity: params.tunch || 99.9,
      fineWeight: fWt,
      inFineWeight: !isDebit ? fWt : 0,
      outFineWeight: isDebit ? fWt : 0,
      performedBy: params.createdBy || "System Admin",
      notes: params.description,
      remarks: `Karigar ${karigar.name} — ${params.transactionType} (${fWt}g Fine)`,
    });
  } catch (uErr) {
    console.warn("[recordKarigarLedgerEntry Universal Ledger Warning]", uErr);
  }

  return { karigar, ledgerDoc };
}


export const getJobworks = async (req: Request, res: Response): Promise<void> => {
  try {
    const activeKarigars = await Karigar.find().lean();
    if (activeKarigars.length === 0) {
      res.json([]);
      return;
    }

    const validKarigarNames = new Set(activeKarigars.map((k) => k.name.trim().toLowerCase()));
    const validKarigarIds = new Set(activeKarigars.map((k) => k._id.toString()));
    const validKarigarCodes = new Set(activeKarigars.map((k) => k.code?.trim().toLowerCase()).filter(Boolean));

    const jobworks = await Jobwork.find().sort({ createdAt: -1 }).lean();

    const validJobs = jobworks.filter((j) => {
      const k1Match =
        (j.karigarName && validKarigarNames.has(j.karigarName.trim().toLowerCase())) ||
        (j.karigarId && validKarigarIds.has(j.karigarId.toString())) ||
        (j.karigarId && validKarigarCodes.has(j.karigarId.toString().trim().toLowerCase()));

      const k2Match =
        (j.karigar2Name && validKarigarNames.has(j.karigar2Name.trim().toLowerCase())) ||
        (j.karigar2Id && validKarigarIds.has(j.karigar2Id.toString()));

      const k3Match =
        (j.karigar3Name && validKarigarNames.has(j.karigar3Name.trim().toLowerCase())) ||
        (j.karigar3Id && validKarigarIds.has(j.karigar3Id.toString()));

      return k1Match || k2Match || k3Match;
    });

    res.json(validJobs);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { karigarId, karigarName } = req.body;

    if (!karigarId && !karigarName) {
      res.status(400).json({ error: "Karigar selection is required to issue jobwork" });
      return;
    }

    let karigar = null;
    if (karigarId) {
      karigar = (await Karigar.findById(karigarId)) || (await Karigar.findOne({ code: karigarId }));
    }
    if (!karigar && karigarName) {
      karigar = await Karigar.findOne({ name: karigarName });
    }

    if (!karigar) {
      res.status(400).json({ error: "Karigar profile not found. Please create a Karigar profile first." });
      return;
    }

    if (!req.body.jobNo) {
      const count = await Jobwork.countDocuments();
      req.body.jobNo = `JOB-${String(count + 1).padStart(3, "0")}`;
    }

    req.body.karigarId = karigar._id.toString();
    req.body.karigarName = karigar.name;

    const newJobwork = new Jobwork(req.body);
    const saved = await newJobwork.save();

    // Auto-update Karigar fine gold liability & ledger entry
    if (saved.karigarId && saved.fineGoldIssued) {
      const kId = saved.karigarId;
      const fineIssued = Number(saved.fineGoldIssued) || 0;

      await Karigar.findByIdAndUpdate(kId, {
        $inc: {
          goldIssued: fineIssued,
          fineGoldBalance: fineIssued,
          jobCount: 1,
        },
      });

      await LedgerEntry.create({
        date: saved.issueDate || new Date().toISOString().split("T")[0],
        voucher: saved.jobNo,
        vno: saved.jobNo,
        party: saved.karigarName,
        account: "FINE GOLD ISSUE A/C",
        particulars: `Fine Gold ${fineIssued}g issued for Jobwork ${saved.jobNo} (${saved.itemName})`,
        debit: fineIssued,
        credit: 0,
        balance: fineIssued,
        voucherType: "Fine Gold Issue",
      });
    }

    // Sync all stage additions, deductions, and handovers across Universal Ledger, Karigar Ledger, and Balances
    await syncJobworkLedgerEntries(saved);

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export async function syncJobworkLedgerEntries(job: any): Promise<void> {
  try {
    const jobNo = job.jobNo;
    const jobIdStr = String(job._id);
    const tenantId = job.tenantId || "default-tenant";
    const itemName = job.itemName || "Custom Ornament";

    // 1. Clear previous stage/handover/inventory ledger entries for this job to avoid duplicates
    await UniversalLedgerEntry.deleteMany({
      $or: [
        { referenceNumber: new RegExp(`^${jobNo}`, "i") },
        { referenceId: jobIdStr },
        { referenceId: new RegExp(`^${jobNo}`, "i") },
        { remarks: new RegExp(jobNo, "i") },
        { notes: new RegExp(jobNo, "i") },
      ],
    });

    await KarigarMetalLedger.deleteMany({
      $or: [
        { jobNumber: new RegExp(`^${jobNo}`, "i") },
        { jobId: jobIdStr },
      ],
    });

    await LedgerEntry.deleteMany({
      $or: [
        { voucher: new RegExp(`${jobNo}`, "i") },
        { vno: new RegExp(`${jobNo}`, "i") },
        { voucher: new RegExp(`^JOB-ISS`, "i") },
      ],
    });

    // Gross weight issued from inventory (e.g. 100g)
    const grossIssued = Number(job.pureGoldIssued || job.grossWeight || job.fineGoldIssued || 0);
    const pureIssued = grossIssued;
    const issueDate = job.issueDate ? new Date(job.issueDate) : new Date();
    const today = new Date();

    const recordEvent = async (params: {
      karigarId: string;
      karigarName: string;
      fromKarigarName?: string;
      toKarigarName?: string;
      transactionType: string;
      direction: "CREDIT" | "DEBIT";
      voucherNo: string;
      grossWeight: number;
      fineWeight: number;
      touch: number;
      inQty?: number;
      outQty?: number;
      inWeight?: number;
      outWeight?: number;
      balanceWeight?: number;
      description: string;
      date?: Date;
    }) => {
      if (!params.karigarName) return;
      const isCredit = params.direction === "CREDIT";
      const gWt = Math.abs(params.grossWeight);
      const fWt = Math.abs(params.fineWeight);
      const txDate = params.date || today;
      const dateStr = txDate.toISOString().split("T")[0];

      const inW = params.inWeight !== undefined ? params.inWeight : (isCredit ? gWt : 0);
      const outW = params.outWeight !== undefined ? params.outWeight : (!isCredit ? gWt : 0);
      const inF = inW > 0 ? fWt : 0;
      const outF = outW > 0 ? fWt : 0;

      // A. UniversalLedgerEntry (Universal Karigar Live Metal Ledger)
      await LedgerService.recordTransaction({
        tenantId,
        module: "KARIGAR",
        subModule: "JOBWORK",
        transactionType: params.transactionType,
        transactionDate: txDate,
        referenceType: "JOBWORK",
        referenceId: jobNo,
        referenceNumber: jobNo,
        partyType: "Karigar",
        partyId: params.karigarId,
        partyName: params.karigarName,
        fromPartyName: params.fromKarigarName,
        toPartyName: params.toKarigarName,
        productName: itemName,
        grossWeight: gWt,
        netWeight: gWt,
        purity: params.touch,
        fineWeight: fWt,
        inQuantity: params.inQty || 0,
        outQuantity: params.outQty || 0,
        inWeight: inW,
        outWeight: outW,
        inFineWeight: inF,
        outFineWeight: outF,
        debitAmount: 0,
        creditAmount: 0,
        balanceWeight: params.balanceWeight !== undefined ? params.balanceWeight : gWt,
        performedBy: "System Admin",
        remarks: params.description,
        notes: params.description,
      });

      // B. KarigarMetalLedger (Individual Karigar Statement & Passbook)
      await KarigarMetalLedger.create({
        tenantId,
        karigarId: params.karigarId,
        karigarName: params.karigarName,
        jobId: jobIdStr,
        jobNumber: jobNo,
        voucherNo: params.voucherNo,
        transactionType: params.transactionType as any,
        direction: params.direction,
        grossWeight: gWt,
        fineWeight: fWt,
        tunch: params.touch,
        quantity: gWt,
        khataDelta: isCredit ? -fWt : fWt,
        jobMaterialDelta: 0,
        description: params.description,
        createdBy: "System Admin",
      });

      // C. LedgerEntry (General Financial & Fine Gold Ledger)
      await LedgerEntry.create({
        date: dateStr,
        voucher: params.voucherNo,
        vno: jobNo,
        party: params.karigarName,
        account: isCredit ? "FINE GOLD RECEIVE / ADDITION A/C" : "FINE GOLD ISSUE / DEDUCTION A/C",
        particulars: params.description,
        debit: 0,
        credit: 0,
        balance: 0,
        metalType: "Gold",
        grossWeight: gWt,
        fineWeight: fWt,
        goldWeight: fWt,
        goldDebit: !isCredit ? fWt : 0,
        goldCredit: isCredit ? fWt : 0,
        goldBalance: fWt,
        voucherType: params.transactionType,
      });
    };

    // 1. Initial Pure Gold Issue to Karigar 1
    const _stg1TouchForIssue = Number(job.stage1Touch || job.touchPurity || 99.5);
    // CRITICAL: use fineGoldIssued directly (purity-adjusted fine weight); fallback to gross × touch%
    const issueFineWeight = Number(job.fineGoldIssued) > 0
      ? Number(job.fineGoldIssued)
      : parseFloat(((grossIssued * _stg1TouchForIssue) / 100).toFixed(3));

    if (grossIssued > 0 && job.karigarName) {
      await recordEvent({
        karigarId: String(job.karigarId || ""),
        karigarName: job.karigarName,
        fromKarigarName: "HQ Vault",
        toKarigarName: job.karigarName,
        transactionType: "ISSUE_TO_KARIGAR",
        direction: "DEBIT",
        voucherNo: `VCH-ISS-${jobNo}`,
        grossWeight: grossIssued,
        fineWeight: issueFineWeight,
        touch: _stg1TouchForIssue,
        inQty: 0,
        outQty: 1,
        inWeight: 0,
        outWeight: grossIssued,
        balanceWeight: grossIssued,
        description: `HQ Vault se ${grossIssued}g gold (@ ${_stg1TouchForIssue}% = ${issueFineWeight}g fine) Karigar ${job.karigarName} ko issue kiya (Jobwork ${jobNo} - ${itemName})`,
        date: issueDate,
      });
    }

    // Stage 1 calculations
    const stg1Added = Number(job.stage1MetalAdded || 0);
    // Use ONLY stage1Touch — never fallback to job.touchPurity (avoids stage cross-contamination)
    const stg1Touch = _stg1TouchForIssue; // same touch used for initial issue
    const stg1Net = grossIssued + stg1Added;
    const stg1Fine = parseFloat(((stg1Net * stg1Touch) / 100).toFixed(3));
    // Fine change relative to issued fine (which is already at stg1Touch purity)
    const pureIssuedFine = issueFineWeight;
    const fineChange1 = parseFloat((stg1Fine - pureIssuedFine).toFixed(3));

    // 2. Stage 1 Metal Added / Deducted
    if (stg1Added !== 0 && job.karigarName) {
      if (stg1Added > 0) {
        await recordEvent({
          karigarId: String(job.karigarId || ""),
          karigarName: job.karigarName,
          fromKarigarName: job.karigarName,
          toKarigarName: job.karigarName,
          transactionType: "METAL_ADDED",
          direction: "CREDIT",
          voucherNo: `VCH-ADD-${jobNo}-STG1`,
          grossWeight: stg1Added,
          fineWeight: Math.abs(fineChange1),
          touch: stg1Touch,
          inWeight: stg1Added,
          outWeight: 0,
          balanceWeight: stg1Net,
          description: `Karigar ${job.karigarName} ne Step 1 (${job.karigar1Role || 'Casting & Moulding'}) me +${stg1Added}g metal add kiya (Fine: +${fineChange1}g @ ${stg1Touch}% Touch)`,
        });
      } else {
        await recordEvent({
          karigarId: String(job.karigarId || ""),
          karigarName: job.karigarName,
          fromKarigarName: job.karigarName,
          toKarigarName: job.karigarName,
          transactionType: "METAL_DEDUCTED",
          direction: "DEBIT",
          voucherNo: `VCH-SUB-${jobNo}-STG1`,
          grossWeight: Math.abs(stg1Added),
          fineWeight: Math.abs(fineChange1),
          touch: stg1Touch,
          inWeight: 0,
          outWeight: Math.abs(stg1Added),
          balanceWeight: stg1Net,
          description: `Karigar ${job.karigarName} ne Step 1 me ${stg1Added}g metal deduct/loss kiya (Fine: ${fineChange1}g @ ${stg1Touch}% Touch)`,
        });
      }
    }

    // 3. Stage 1 Handover to Karigar 2
    if (job.karigar2Name && (job.currentStage >= 2 || job.status === "Completed & Restocked" || job.status === "COMPLETED")) {
      // Karigar 1 hands over to Karigar 2 -> OUTWARD for Karigar 1
      await recordEvent({
        karigarId: String(job.karigarId || ""),
        karigarName: job.karigarName,
        fromKarigarName: job.karigarName,
        toKarigarName: job.karigar2Name,
        transactionType: "STAGE_HANDOVER",
        direction: "CREDIT",
        voucherNo: `VCH-HND-OUT-${jobNo}-STG1`,
        grossWeight: stg1Net,
        fineWeight: stg1Fine,
        touch: stg1Touch,
        inWeight: 0,
        outWeight: stg1Net,
        balanceWeight: stg1Net,
        description: `Stage 1 Handover: Karigar ${job.karigarName} ne aage ${stg1Net}g (@ ${stg1Touch}% Touch = ${stg1Fine}g fine) Karigar ${job.karigar2Name} ko diya (Job ${jobNo})`,
      });

      // Karigar 2 receives from Karigar 1 -> INWARD for Karigar 2
      await recordEvent({
        karigarId: String(job.karigar2Id || ""),
        karigarName: job.karigar2Name,
        fromKarigarName: job.karigarName,
        toKarigarName: job.karigar2Name,
        transactionType: "STAGE_RECEIPT",
        direction: "DEBIT",
        voucherNo: `VCH-HND-IN-${jobNo}-STG2`,
        grossWeight: stg1Net,
        fineWeight: stg1Fine,
        touch: stg1Touch,
        inWeight: stg1Net,
        outWeight: 0,
        balanceWeight: stg1Net,
        description: `Stage 2 Receipt: Karigar ${job.karigar2Name} ne ${stg1Net}g (@ ${stg1Touch}% Touch = ${stg1Fine}g fine) Karigar ${job.karigarName} se prapt kiya (Job ${jobNo})`,
      });
    }

    // Stage 2 calculations
    const stg2Added = Number(job.stage2MetalAdded || 0);
    // Use ONLY stage2Touch — never fallback to job.touchPurity
    const stg2Touch = Number(job.stage2Touch || job.targetPurity || 91.6);
    const stg2Net = stg1Net + stg2Added;
    const stg2Fine = parseFloat(((stg2Net * stg2Touch) / 100).toFixed(3));
    // Fine baseline = what karigar 2 RECEIVED (stg1Net at stg2Touch)
    const stg1FineAsReceivedByK2 = parseFloat(((stg1Net * stg2Touch) / 100).toFixed(3));
    const fineChange2 = parseFloat((stg2Fine - stg1FineAsReceivedByK2).toFixed(3));

    // 4. Stage 2 Metal Added / Deducted
    if (stg2Added !== 0 && job.karigar2Name) {
      if (stg2Added > 0) {
        await recordEvent({
          karigarId: String(job.karigar2Id || ""),
          karigarName: job.karigar2Name,
          fromKarigarName: job.karigar2Name,
          toKarigarName: job.karigar2Name,
          transactionType: "METAL_ADDED",
          direction: "CREDIT",
          voucherNo: `VCH-ADD-${jobNo}-STG2`,
          grossWeight: stg2Added,
          fineWeight: Math.abs(fineChange2),
          touch: stg2Touch,
          inWeight: stg2Added,
          outWeight: 0,
          balanceWeight: stg2Net,
          description: `Karigar ${job.karigar2Name} ne Step 2 (${job.karigar2Role || 'Setting & Stone Work'}) me +${stg2Added}g metal add kiya (Fine: +${fineChange2}g @ ${stg2Touch}% Touch)`,
        });
      } else {
        await recordEvent({
          karigarId: String(job.karigar2Id || ""),
          karigarName: job.karigar2Name,
          fromKarigarName: job.karigar2Name,
          toKarigarName: job.karigar2Name,
          transactionType: "METAL_DEDUCTED",
          direction: "DEBIT",
          voucherNo: `VCH-SUB-${jobNo}-STG2`,
          grossWeight: Math.abs(stg2Added),
          fineWeight: Math.abs(fineChange2),
          touch: stg2Touch,
          inWeight: 0,
          outWeight: Math.abs(stg2Added),
          balanceWeight: stg2Net,
          description: `Karigar ${job.karigar2Name} ne Step 2 me ${stg2Added}g metal deduct/loss kiya (Fine: ${fineChange2}g @ ${stg2Touch}% Touch)`,
        });
      }
    }

    // 5. Stage 2 Handover to Karigar 3
    if (job.karigar3Name && (job.currentStage >= 3 || job.status === "Completed & Restocked" || job.status === "COMPLETED")) {
      // Karigar 2 hands over to Karigar 3 -> OUTWARD for Karigar 2
      await recordEvent({
        karigarId: String(job.karigar2Id || ""),
        karigarName: job.karigar2Name,
        fromKarigarName: job.karigar2Name,
        toKarigarName: job.karigar3Name,
        transactionType: "STAGE_HANDOVER",
        direction: "CREDIT",
        voucherNo: `VCH-HND-OUT-${jobNo}-STG2`,
        grossWeight: stg2Net,
        fineWeight: stg2Fine,
        touch: stg2Touch,
        inWeight: 0,
        outWeight: stg2Net,
        balanceWeight: stg2Net,
        description: `Stage 2 Handover: Karigar ${job.karigar2Name} ne aage ${stg2Net}g (@ ${stg2Touch}% Touch = ${stg2Fine}g fine) Karigar ${job.karigar3Name} ko diya (Job ${jobNo})`,
      });

      // Karigar 3 receives from Karigar 2 -> INWARD for Karigar 3
      await recordEvent({
        karigarId: String(job.karigar3Id || ""),
        karigarName: job.karigar3Name,
        fromKarigarName: job.karigar2Name,
        toKarigarName: job.karigar3Name,
        transactionType: "STAGE_RECEIPT",
        direction: "DEBIT",
        voucherNo: `VCH-HND-IN-${jobNo}-STG3`,
        grossWeight: stg2Net,
        fineWeight: stg2Fine,
        touch: stg2Touch,
        inWeight: stg2Net,
        outWeight: 0,
        balanceWeight: stg2Net,
        description: `Stage 3 Receipt: Karigar ${job.karigar3Name} ne ${stg2Net}g (@ ${stg2Touch}% Touch = ${stg2Fine}g fine) Karigar ${job.karigar2Name} se prapt kiya (Job ${jobNo})`,
      });
    }

    // Stage 3 calculations
    const activeK3Name = job.karigar3Name || job.karigar2Name || job.karigarName;
    const activeK3Id = String(job.karigar3Id || job.karigar2Id || job.karigarId || "");
    const baseForStg3 = job.karigar3Name ? stg2Net : (job.karigar2Name ? stg1Net : pureIssued);
    const baseFineForStg3 = job.karigar3Name ? stg2Fine : (job.karigar2Name ? stg1Fine : pureIssuedFine);

    const stg3Added = Number(job.stage3MetalAdded || 0);
    // Use ONLY stage3Touch — never fallback to job.touchPurity
    const stg3Touch = Number(job.stage3Touch || job.targetPurity || 91.6);
    const stg3Net = job.netWeight || (baseForStg3 + stg3Added);
    const stg3Fine = parseFloat(((stg3Net * stg3Touch) / 100).toFixed(3));
    // Fine baseline = what the stage 3 karigar received (baseForStg3 at stg3Touch)
    const baseFineAtStg3Touch = parseFloat(((baseForStg3 * stg3Touch) / 100).toFixed(3));
    const fineChange3 = parseFloat((stg3Fine - baseFineAtStg3Touch).toFixed(3));

    // 6. Stage 3 Metal Added / Deducted (Loss)
    if (stg3Added !== 0 && activeK3Name) {
      if (stg3Added < 0) {
        await recordEvent({
          karigarId: activeK3Id,
          karigarName: activeK3Name,
          fromKarigarName: activeK3Name,
          toKarigarName: activeK3Name,
          transactionType: "METAL_DEDUCTED",
          direction: "DEBIT",
          voucherNo: `VCH-SUB-${jobNo}-STG3`,
          grossWeight: Math.abs(stg3Added),
          fineWeight: Math.abs(fineChange3),
          touch: stg3Touch,
          inWeight: 0,
          outWeight: Math.abs(stg3Added),
          balanceWeight: stg3Net,
          description: `Karigar ${activeK3Name} ne Step 3 (${job.karigar3Role || 'Polishing & Hallmarking'}) me ${stg3Added}g deduct / polish loss kiya (Fine: ${fineChange3}g @ ${stg3Touch}% Touch)`,
        });
      } else {
        await recordEvent({
          karigarId: activeK3Id,
          karigarName: activeK3Name,
          fromKarigarName: activeK3Name,
          toKarigarName: activeK3Name,
          transactionType: "METAL_ADDED",
          direction: "CREDIT",
          voucherNo: `VCH-ADD-${jobNo}-STG3`,
          grossWeight: stg3Added,
          fineWeight: Math.abs(fineChange3),
          touch: stg3Touch,
          inWeight: stg3Added,
          outWeight: 0,
          balanceWeight: stg3Net,
          description: `Karigar ${activeK3Name} ne Step 3 me +${stg3Added}g metal add kiya (Fine: +${fineChange3}g @ ${stg3Touch}% Touch)`,
        });
      }
    }

    // 7. Vault Restock (if completed/restocked)
    if ((job.status === "Completed & Restocked" || job.status === "COMPLETED") && activeK3Name) {
      await recordEvent({
        karigarId: activeK3Id,
        karigarName: activeK3Name,
        fromKarigarName: activeK3Name,
        toKarigarName: "HQ Vault",
        transactionType: "VAULT_RESTOCK",
        direction: "CREDIT",
        voucherNo: `VCH-VLT-${jobNo}`,
        grossWeight: stg3Net,
        fineWeight: stg3Fine,
        touch: stg3Touch,
        inQty: 1,
        outQty: 0,
        inWeight: stg3Net,
        outWeight: 0,
        balanceWeight: stg3Net,
        description: `Finished item Tag #${job.savedLotId || jobNo} restocked to Vault: ${stg3Net}g (@ ${stg3Touch}% = ${stg3Fine}g fine) Karigar ${activeK3Name} se prapt hua`,
      });
    }

    // 8. Sync Karigar balance profiles in database
    const affectedKIds = [job.karigarId, job.karigar2Id, job.karigar3Id].filter(Boolean);
    const allJobs = await Jobwork.find().lean();
    const KarigarVoucher = (await import("../models/KarigarVoucher")).default;
    const allVch = await KarigarVoucher.find().lean();

    for (const kId of affectedKIds) {
      if (!kId || !String(kId).match(/^[0-9a-fA-F]{24}$/)) continue;
      const kDoc = await Karigar.findById(kId);
      if (!kDoc) continue;

      let goldIssuedSum = 0;
      let goldReturnedSum = 0;
      let jobCountSum = 0;

      for (const j of allJobs) {
        const isK1 = String(j.karigarId) === String(kId);
        const isK2 = String(j.karigar2Id) === String(kId);
        const isK3 = String(j.karigar3Id) === String(kId);

        if (isK1 || isK2 || isK3) {
          jobCountSum += 1;
        }

        // jGross = raw gross weight issued (used for stage weight arithmetic: gross + stg1Added etc.)
        // jFineIssued = fine gold content of issued metal (already purity-adjusted)
        const jGross = Number(j.pureGoldIssued || j.fineGoldIssued || 0);
        const jFineIssued = Number(j.fineGoldIssued || j.pureGoldIssued || 0);

        const jTgtTouch = j.touchPurity || 99.5;
        // Stage net weights are computed on GROSS basis (physical weight in/out)
        const jStg1Net = jGross + Number(j.stage1MetalAdded || 0);
        const jStg1Touch = j.stage1Touch || jTgtTouch;
        const jStg1Fine = parseFloat(((jStg1Net * jStg1Touch) / 100).toFixed(3));

        const jStg2Net = jStg1Net + Number(j.stage2MetalAdded || 0);
        const jStg2Touch = j.stage2Touch || jTgtTouch;
        const jStg2Fine = parseFloat(((jStg2Net * jStg2Touch) / 100).toFixed(3));

        const jStg3Net = j.netWeight || (jStg2Net + Number(j.stage3MetalAdded || 0));
        const jStg3Touch = j.stage3Touch || jTgtTouch;
        const jStg3Fine = parseFloat(((jStg3Net * jStg3Touch) / 100).toFixed(3));

        if (isK1) {
          // K1 goldIssued = fine gold content of what was issued from inventory
          goldIssuedSum += jFineIssued;
          if (j.karigar2Id || j.karigar2Name || (j.currentStage || 0) >= 2 || j.status === "Completed & Restocked") {
            goldReturnedSum += jStg1Fine;
          }
        }

        if (isK2) {
          goldIssuedSum += jStg1Fine;
          if (j.karigar3Id || j.karigar3Name || (j.currentStage || 0) >= 3 || j.status === "Completed & Restocked") {
            goldReturnedSum += jStg2Fine;
          }
        }

        if (isK3) {
          const hasK2 = !!(j.karigar2Id || j.karigar2Name);
          const incFine = hasK2 ? jStg2Fine : jStg1Fine;
          goldIssuedSum += incFine;
          if (j.status === "Completed & Restocked" || j.status === "COMPLETED" || j.returnDate) {
            goldReturnedSum += jStg3Fine;
          }
        }
      }

      for (const v of allVch) {
        if (String(v.karigarId) === String(kId)) {
          const vFine = Number(v.totalFineGold || 0);
          if (v.voucherType === "ISSUE") goldIssuedSum += vFine;
          else if (v.voucherType === "RECEIVE") goldReturnedSum += vFine;
        }
      }

      const opFine = Number(kDoc.openingFineGold || 0);
      const newBalance = parseFloat((opFine + (goldIssuedSum - goldReturnedSum)).toFixed(3));

      kDoc.goldIssued = parseFloat(goldIssuedSum.toFixed(3));
      kDoc.goldReturned = parseFloat(goldReturnedSum.toFixed(3));
      kDoc.fineGoldBalance = newBalance;
      kDoc.fineGoldKhata = newBalance;
      kDoc.jobMaterialBalance = parseFloat(Math.max(0, goldIssuedSum - goldReturnedSum).toFixed(3));
      kDoc.jobCount = jobCountSum;
      await kDoc.save();
    }
  } catch (err) {
    console.error("[syncJobworkLedgerEntries Error]", err);
  }
}

export const updateJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = String(id);
    let query: any = { _id: idStr };
    if (!idStr.match(/^[0-9a-fA-F]{24}$/)) {
      query = { jobNo: idStr };
    }

    const previousJob = await Jobwork.findOne(query);
    const updated = await Jobwork.findOneAndUpdate(query, req.body, { new: true });
    if (!updated) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    // Auto-update Karigar liability upon completion
    if (
      updated.status === "Completed & Inwarded" &&
      previousJob &&
      previousJob.status !== "Completed & Inwarded"
    ) {
      const kId = updated.karigarId;
      const fineReturned = Number(updated.fineGoldReturned) || 0;
      const scrapWt = Number(updated.returnedScrapWeight) || 0;
      const scrapTouch = Number(updated.returnedScrapPurity) || 91.6;
      const fineScrapReturned = (scrapWt * scrapTouch) / 100;
      const totalFineCredited = fineReturned + fineScrapReturned;

      await Karigar.findByIdAndUpdate(kId, {
        $inc: {
          goldReturned: fineReturned,
          fineGoldBalance: -totalFineCredited,
        },
      });

      await LedgerEntry.create({
        date: updated.returnDate || new Date().toISOString().split("T")[0],
        voucher: updated.jobNo,
        vno: updated.jobNo,
        party: updated.karigarName,
        account: "FINE GOLD RECEIVE A/C",
        particulars: `Finished Gold (${fineReturned}g) & Scrap (${fineScrapReturned.toFixed(3)}g) received for Jobwork ${updated.jobNo}`,
        debit: 0,
        credit: totalFineCredited,
        balance: 0,
        voucherType: "Fine Gold Receive",
      });

      // Post Karigar Labour Payable Ledger
      const labourPercent = Number(updated.labourPercentage) || 0;
      const grossWt = Number(updated.grossWeight) || 0;
      const estimatedLabourAmt = updated.labourBilling?.labourAmount || (grossWt * 100 * labourPercent);

      if (estimatedLabourAmt > 0) {
        await Karigar.findByIdAndUpdate(kId, {
          $inc: { cashBalance: -estimatedLabourAmt },
        });

        await LedgerEntry.create({
          date: updated.returnDate || new Date().toISOString().split("T")[0],
          voucher: updated.jobNo,
          vno: updated.jobNo,
          party: updated.karigarName,
          account: "KARIGAR LABOUR PAYABLE",
          particulars: `Labour charges credited for Jobwork ${updated.jobNo} (${grossWt}g @ ${labourPercent}%)`,
          debit: 0,
          credit: estimatedLabourAmt,
          balance: estimatedLabourAmt,
          voucherType: "Labour Credit",
        });
      }
    }

    // Recalculate weights if stage metal additions were updated
    const pureIssued = updated.pureGoldIssued || updated.fineGoldIssued || 0;
    const stg1Net = pureIssued + (Number(updated.stage1MetalAdded) || 0);
    const stg2Net = stg1Net + (Number(updated.stage2MetalAdded) || 0);
    const stg3Net = stg2Net + (Number(updated.stage3MetalAdded) || 0) - (Number(updated.stage3GramsSubtracted) || 0);

    const currentStg = updated.currentStage || 1;
    const calcNet = currentStg >= 3 ? stg3Net : (currentStg === 2 ? stg2Net : stg1Net);
    if (calcNet > 0) {
      updated.netWeight = calcNet;
      if (!updated.grossWeight || updated.grossWeight < calcNet) {
        updated.grossWeight = calcNet;
      }
      const activeTouch = currentStg >= 3
        ? (updated.stage3Touch || updated.touchPurity || 91.6)
        : currentStg === 2
        ? (updated.stage2Touch || updated.touchPurity || 91.6)
        : (updated.stage1Touch || updated.touchPurity || 99.5);

      updated.touchPurity = activeTouch;
      updated.fineGoldReturned = parseFloat(((calcNet * activeTouch) / 100).toFixed(3));
      await updated.save();
    }

    // Sync all stage additions, deductions, and handovers across Universal Ledger, Karigar Ledger, and Balances
    await syncJobworkLedgerEntries(updated);

    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = String(id).trim();
    let query: any = { _id: idStr };
    if (!idStr.match(/^[0-9a-fA-F]{24}$/)) {
      query = { jobNo: idStr };
    }

    const job = await Jobwork.findOne(query);
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const jobNo = job.jobNo;
    const jobIdStr = String(job._id);
    const jobRegex = new RegExp(jobNo, "i");

    // 1. PURGE FINISHED / RESTOCKED INVENTORY LOTS
    const lotIdToDelete = job.savedLotId;
    const linkedLots = await InventoryLot.find({
      $or: [
        ...(lotIdToDelete && lotIdToDelete.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: lotIdToDelete }] : []),
        { lot: jobRegex },
        { barcode: jobRegex },
        { sku: jobRegex },
        { remark: jobRegex },
      ],
    });

    const linkedLotIds = linkedLots.map((l) => String(l._id));
    if (linkedLotIds.length > 0) {
      await InventoryLot.deleteMany({ _id: { $in: linkedLotIds } });
    }

    // 2. RESTORE SOURCE INVENTORY LOT (if metal was deducted from inventory)
    if (job.sourceLotId) {
      try {
        let sourceLot = null;
        if (job.sourceLotId.match(/^[0-9a-fA-F]{24}$/)) {
          sourceLot = await InventoryLot.findById(job.sourceLotId);
        }
        if (!sourceLot) {
          sourceLot = await InventoryLot.findOne({
            $or: [{ lot: job.sourceLotId }, { barcode: job.sourceLotId }, { sku: job.sourceLotId }],
          });
        }
        if (sourceLot) {
          const wtToRestore = Number(job.pureGoldIssued || job.fineGoldIssued) || 0;
          if (wtToRestore > 0) {
            const curNet = Number(sourceLot.currentNetWeight ?? sourceLot.weight ?? 0);
            const curGross = Number(sourceLot.currentGrossWeight ?? sourceLot.grossWeight ?? 0);
            sourceLot.currentNetWeight = parseFloat((curNet + wtToRestore).toFixed(3));
            sourceLot.weight = sourceLot.currentNetWeight;
            sourceLot.currentGrossWeight = parseFloat((curGross + wtToRestore).toFixed(3));
            sourceLot.grossWeight = sourceLot.currentGrossWeight;
            sourceLot.pieces = (sourceLot.pieces || 0) + (job.pieces || 1);
            sourceLot.availableQuantity = sourceLot.pieces;
            if (sourceLot.ratePerGram && sourceLot.ratePerGram > 0) {
              sourceLot.currentStockValue = Math.round(sourceLot.weight * sourceLot.ratePerGram);
            }
            if (sourceLot.status === "Issued to Karigar" || sourceLot.status === "Out of Stock") {
              sourceLot.status = "In Stock";
            }
            await sourceLot.save();
          }
        }
      } catch (err) {
        console.warn("[deleteJobwork] Failed to restore source lot weight:", err);
      }
    }

    // 3. PURGE STOCK MOVEMENTS
    await StockMovement.deleteMany({
      $or: [
        { referenceId: jobRegex },
        { remarks: jobRegex },
        { notes: jobRegex },
        ...(linkedLotIds.length > 0 ? [{ productId: { $in: linkedLotIds } }] : []),
      ],
    });

    // 4. PURGE KARIGAR METAL LEDGERS & KARIGAR VOUCHERS
    await KarigarMetalLedger.deleteMany({
      $or: [
        { jobId: jobIdStr },
        { jobNumber: jobRegex },
        { voucherNo: jobRegex },
        { description: jobRegex },
      ],
    });

    await KarigarVoucher.deleteMany({
      $or: [
        { billNo: jobRegex },
        { narration: jobRegex },
        { "items.remarks": jobRegex },
      ],
    });

    // 5. PURGE GENERAL LEDGER (LedgerEntry)
    await LedgerEntry.deleteMany({
      $or: [
        { voucher: jobRegex },
        { vno: jobRegex },
        { particulars: jobRegex },
      ],
    });

    // 6. PURGE UNIVERSAL LEDGER (UniversalLedgerEntry)
    await UniversalLedgerEntry.deleteMany({
      $or: [
        { referenceId: jobIdStr },
        { referenceId: jobRegex },
        { referenceNumber: jobRegex },
        { remarks: jobRegex },
        { notes: jobRegex },
      ],
    });

    // 7. GATHER AFFECTED KARIGARS & RECALCULATE BALANCES
    const affectedKarigarIds = new Set<string>();
    if (job.karigarId) affectedKarigarIds.add(String(job.karigarId));
    if (job.karigar2Id) affectedKarigarIds.add(String(job.karigar2Id));
    if (job.karigar3Id) affectedKarigarIds.add(String(job.karigar3Id));
    if (job.stages && Array.isArray(job.stages)) {
      job.stages.forEach((s) => {
        if (s.karigarId) affectedKarigarIds.add(String(s.karigarId));
      });
    }

    // Delete Jobwork record
    await Jobwork.deleteOne({ _id: job._id });

    // Recalculate balances for each affected Karigar from remaining active Jobworks and KarigarVouchers
    const remainingJobs = await Jobwork.find().lean();
    const allRemainingVouchers = await KarigarVoucher.find().lean();

    for (const kId of affectedKarigarIds) {
      if (!kId || !kId.match(/^[0-9a-fA-F]{24}$/)) continue;
      const karigarDoc = await Karigar.findById(kId);
      if (!karigarDoc) continue;

      let remGoldIssued = 0;
      let remGoldReturned = 0;
      let remJobCount = 0;

      for (const rj of remainingJobs) {
        const isK1 = String(rj.karigarId) === kId;
        const isK2 = String(rj.karigar2Id) === kId;
        const isK3 = String(rj.karigar3Id) === kId;

        if (isK1 || isK2 || isK3) {
          remJobCount += 1;
        }

        if (isK1) {
          remGoldIssued += Number(rj.fineGoldIssued || rj.pureGoldIssued || 0);
          if (rj.karigar2Id) {
            const stg1Fine = Number(rj.stage1Touch ? ((rj.netWeight || 0) * rj.stage1Touch) / 100 : rj.fineGoldReturned || 0);
            remGoldReturned += stg1Fine;
          } else if (rj.status === "Completed & Restocked" || rj.status === "COMPLETED") {
            remGoldReturned += Number(rj.fineGoldReturned || 0);
          }
        }

        if (isK2) {
          const stg1Fine = Number(rj.stage1Touch ? ((rj.netWeight || 0) * rj.stage1Touch) / 100 : rj.fineGoldReturned || 0);
          remGoldIssued += stg1Fine;
          if (rj.karigar3Id) {
            const stg2Fine = Number(rj.stage2Touch ? ((rj.netWeight || 0) * rj.stage2Touch) / 100 : rj.fineGoldReturned || 0);
            remGoldReturned += stg2Fine;
          } else if (rj.status === "Completed & Restocked" || rj.status === "COMPLETED") {
            remGoldReturned += Number(rj.fineGoldReturned || 0);
          }
        }

        if (isK3) {
          const stg2Fine = Number(rj.stage2Touch ? ((rj.netWeight || 0) * rj.stage2Touch) / 100 : rj.fineGoldReturned || 0);
          remGoldIssued += stg2Fine;
          if (rj.status === "Completed & Restocked" || rj.status === "COMPLETED") {
            remGoldReturned += Number(rj.fineGoldReturned || 0);
          }
        }
      }

      for (const v of allRemainingVouchers) {
        if (String(v.karigarId) === kId) {
          const vFine = Number(v.totalFineGold || 0);
          if (v.voucherType === "ISSUE") {
            remGoldIssued += vFine;
          } else if (v.voucherType === "RECEIVE") {
            remGoldReturned += vFine;
          }
        }
      }

      const opFine = Number(karigarDoc.openingFineGold || 0);
      const newBal = parseFloat((opFine + remGoldIssued - remGoldReturned).toFixed(3));

      karigarDoc.goldIssued = parseFloat(remGoldIssued.toFixed(3));
      karigarDoc.goldReturned = parseFloat(remGoldReturned.toFixed(3));
      karigarDoc.fineGoldBalance = newBal;
      karigarDoc.fineGoldKhata = newBal;
      karigarDoc.jobMaterialBalance = parseFloat(Math.max(0, remGoldIssued - remGoldReturned).toFixed(3));
      karigarDoc.jobCount = remJobCount;
      await karigarDoc.save();
    }

    res.json({
      message: `Jobwork ${jobNo} and all associated inventory lots, stock movements, karigar ledgers, and financial ledgers purged successfully.`,
      purgedJobNo: jobNo,
      purgedLotsCount: linkedLotIds.length,
    });
  } catch (error) {
    console.error("[deleteJobwork Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// Inter-Karigar / Sub-Supplier Stage Handover Challan
export const addStageChallan = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const job = await Jobwork.findById(id);
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const count = (job.stageChallans?.length || 0) + 1;
    const challanNo = `CHL-${job.jobNo}-${count}`;

    const newChallan = {
      challanNo,
      stageNo: req.body.stageNo || count,
      fromKarigarId: req.body.fromKarigarId || job.karigarId,
      fromKarigarName: req.body.fromKarigarName || job.karigarName,
      toKarigarId: req.body.toKarigarId || "",
      toKarigarName: req.body.toKarigarName || "",
      stageRole: req.body.stageRole || "Casting to Setting",
      grossWeightSent: Number(req.body.grossWeightSent) || 0,
      netWeightSent: Number(req.body.netWeightSent) || 0,
      touchPurity: Number(req.body.touchPurity) || 91.6,
      fineGoldEquivalent: Number(req.body.fineGoldEquivalent) || 0,
      issuedDate: req.body.issuedDate || new Date().toISOString().split("T")[0],
      status: "Handed Over",
      remarks: req.body.remarks || "",
    };

    job.stageChallans = job.stageChallans || [];
    job.stageChallans.push(newChallan as any);
    await job.save();

    res.json({ message: "Stage handover challan created successfully", challan: newChallan, job });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// Settle Karigar Labour via Cash or Fine Gold
export const settleKarigarLabour = async (req: Request, res: Response): Promise<void> => {
  try {
    const { karigarId, amount, mode, fineGoldGms, narration } = req.body;
    const karigar = await Karigar.findById(karigarId);
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const payAmt = Number(amount) || 0;
    const fineGms = Number(fineGoldGms) || 0;

    if (payAmt > 0) {
      karigar.cashBalance = (karigar.cashBalance || 0) + payAmt;
    }
    if (fineGms > 0) {
      karigar.fineGoldBalance = (karigar.fineGoldBalance || 0) - fineGms;
    }
    await karigar.save();

    await LedgerEntry.create({
      date: new Date().toISOString().split("T")[0],
      voucher: `SETTLE-${Date.now().toString().slice(-6)}`,
      vno: `LAB-${karigar.code}`,
      party: karigar.name,
      account: mode === "FINE_GOLD" ? "FINE GOLD LABOUR SETTLEMENT" : "CASH LABOUR SETTLEMENT",
      particulars: narration || `Labour settled via ${mode} (${payAmt ? '₹' + payAmt : fineGms + 'g Fine'})`,
      debit: payAmt,
      credit: 0,
      balance: karigar.cashBalance,
      voucherType: "Labour Settlement",
    });

    res.json({ message: "Karigar labour settled successfully", karigar });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/jobworks/issue-from-inventory (Issue pure metal from stock lot to Karigar)
export const issueMetalFromInventory = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      lotId,
      karigarId,
      karigarName,
      weightIssued,
      piecesIssued,
      itemName,
      targetPurity,
      expectedDate,
      remarks,
    } = req.body;

    if (!lotId || !karigarId || !weightIssued) {
      res.status(400).json({ error: "lotId, karigarId, and weightIssued are required" });
      return;
    }

    // 1. Find Inventory Lot
    let lot = await InventoryLot.findById(lotId);
    if (!lot) {
      lot = await InventoryLot.findOne({ $or: [{ lot: lotId }, { sku: lotId }, { barcode: lotId }] });
    }
    if (!lot) {
      res.status(404).json({ error: "Inventory Lot not found" });
      return;
    }

    const wtToDeduct = Number(weightIssued) || 0;
    let pcsToDeduct = Number(piecesIssued) || 0;

    // Check available stock by net weight
    const currentNet = lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? Number(lot.currentNetWeight) : Number(lot.weight || 0);
    if (wtToDeduct > currentNet && currentNet > 0) {
      res.status(400).json({
        error: `Insufficient stock in lot ${lot.lot}. Available: ${currentNet}g, Requested: ${wtToDeduct}g`,
      });
      return;
    }

    if (wtToDeduct < currentNet && pcsToDeduct >= (lot.pieces || 1)) {
      pcsToDeduct = 0;
    }

    // 2. Record Stock Movement (InventoryService handles stock deduction atomically)
    const tenantId = lot.tenantId || "default-tenant";
    await InventoryService.recordMovement({
      tenantId,
      productId: String(lot._id),
      movementType: "KARIGAR_ISSUE",
      referenceType: "JOBWORK",
      referenceId: lot.lot,
      quantity: pcsToDeduct,
      grossWeight: wtToDeduct,
      netWeight: wtToDeduct,
      rate: lot.ratePerGram || 0,
      totalValue: (lot.ratePerGram || 0) * wtToDeduct,
      locationId: lot.locationId || "MAIN_VAULT",
      locationName: lot.warehouse || "Main HQ Vault",
      remarks: remarks || `Pure metal issued to Karigar ${karigarName} (${weightIssued}g)`,
      allowNegativeStock: true,
    });

    // 3. Calculate Fine Gold Issued (Purity / Tunch)
    let tunch = Number(lot.tunch);
    if (!tunch || isNaN(tunch) || tunch <= 0) {
      if (targetPurity) {
        tunch = parsePurityValue(targetPurity, itemName || lot.itemName);
      } else if (lot.stamp || lot.purity) {
        tunch = parsePurityValue(lot.stamp || lot.purity, lot.itemName);
      } else {
        tunch = (lot.itemName || "").toLowerCase().includes("fine") ? 99.5 : 91.6;
      }
    }
    const fineIssued = parseFloat(((wtToDeduct * tunch) / 100).toFixed(3));

    // 4. Update Karigar Khata Liability
    const karigar = await Karigar.findById(karigarId);
    if (karigar) {
      karigar.goldIssued = (karigar.goldIssued || 0) + fineIssued;
      karigar.fineGoldBalance = (karigar.fineGoldBalance || 0) + fineIssued;
      karigar.jobCount = (karigar.jobCount || 0) + 1;
      await karigar.save();

      await LedgerEntry.create({
        date: new Date().toISOString().split("T")[0],
        voucher: `JOB-ISS-${Date.now().toString().slice(-6)}`,
        vno: lot.lot,
        party: karigar.name,
        partyId: String(karigar._id),
        account: "FINE GOLD ISSUE A/C",
        particulars: `Pure Metal ${wtToDeduct}g (${tunch}%) issued from Inventory Lot #${lot.lot} for ${itemName || "Jobwork"}`,
        debit: 0,
        goldDebit: fineIssued,
        credit: 0,
        balance: karigar.fineGoldBalance,
        voucherType: "Fine Gold Issue",
        items: [
          {
            lot: lot.lot,
            barcode: lot.barcode,
            itemName: itemName || lot.itemName,
            stamp: lot.stamp || `${tunch}%`,
            grossWeight: wtToDeduct,
            netWeight: wtToDeduct,
            tunch: tunch,
            goldFineWeight: fineIssued,
          },
        ],
      });
    }

    // 5. Create Jobwork Order
    const count = await Jobwork.countDocuments();
    const jobNo = `JOB-${String(count + 1).padStart(3, "0")}`;
    const issueDate = new Date().toISOString().split("T")[0];

    const newJob = await Jobwork.create({
      jobNo,
      karigarId: String(karigar ? karigar._id : karigarId),
      karigarName: karigar ? karigar.name : karigarName,
      itemName: itemName || lot.itemName || "Custom Ornaments",
      targetPurity: targetPurity || `${tunch}%`,
      fineGoldIssued: fineIssued,
      pureGoldIssued: wtToDeduct,
      touchPurity: tunch,
      stage1Touch: tunch,
      issueDate,
      expectedDate: expectedDate || "",
      status: "Issued / In Production",
      currentStage: 1,
      sourceLotId: String(lot._id),
      originalGoldLeftWithKarigar: fineIssued,
    });

    await syncJobworkLedgerEntries(newJob);

    res.status(201).json({
      message: "Metal issued from inventory to Karigar successfully",
      jobwork: newJob,
      inventoryLot: lot,
    });
  } catch (error) {
    console.error("[issueMetalFromInventory Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// PUT /api/jobworks/:id/advance-stage (Advance 3-step manufacturing stage 1 -> 2 -> 3)
export const advanceJobworkStage = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      stageNo,
      returnedWeight,
      touchPurity,
      nextKarigarId,
      nextKarigarName,
      nextStageRole,
      remarks,
    } = req.body;

    const job = await Jobwork.findById(id);
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const targetStage = Number(stageNo) || (job.currentStage || 1) + 1;
    if (targetStage > 3) {
      res.status(400).json({ error: "Maximum stage is 3. Use complete-and-restock for completion." });
      return;
    }

    const retWt = Number(returnedWeight) || 0;
    const tch = Number(touchPurity) || 99.5;
    const fineRet = parseFloat(((retWt * tch) / 100).toFixed(3));
    const today = new Date().toISOString().split("T")[0];

    if (targetStage === 2) {
      // Handover from Karigar 1 -> Karigar 2
      const senderKId = job.karigarId;
      const senderKName = job.karigarName;

      if (senderKId && fineRet > 0) {
        const k1 = await Karigar.findById(senderKId);
        if (k1) {
          k1.goldReturned = (k1.goldReturned || 0) + fineRet;
          k1.fineGoldBalance = (k1.fineGoldBalance || 0) - fineRet;
          await k1.save();
        }

        await LedgerEntry.create({
          date: today,
          voucher: `${job.jobNo}-STG1`,
          vno: job.jobNo,
          party: senderKName,
          account: "FINE GOLD HANDOVER A/C",
          particulars: `Stage 1 Refining returned (${retWt}g @ ${tch}% = ${fineRet}g fine). Handed over to Karigar ${nextKarigarName || 'Stage 2'}`,
          debit: 0,
          credit: fineRet,
          balance: 0,
          voucherType: "Fine Gold Handover",
        });
      }

      if (nextKarigarId) {
        const k2 = await Karigar.findById(nextKarigarId);
        const k2Name = k2 ? k2.name : (nextKarigarName || "Karigar 2");
        if (k2) {
          k2.goldIssued = (k2.goldIssued || 0) + fineRet;
          k2.fineGoldBalance = (k2.fineGoldBalance || 0) + fineRet;
          k2.jobCount = (k2.jobCount || 0) + 1;
          await k2.save();
        }

        await LedgerEntry.create({
          date: today,
          voucher: `${job.jobNo}-STG2-ISS`,
          vno: job.jobNo,
          party: k2Name,
          account: "FINE GOLD ISSUE A/C",
          particulars: `Stage 2 Making received ${fineRet}g fine gold from Karigar ${senderKName} (Job #${job.jobNo})`,
          debit: fineRet,
          credit: 0,
          balance: fineRet,
          voucherType: "Fine Gold Issue",
        });

        job.karigar2Id = String(nextKarigarId);
        job.karigar2Name = k2Name;
      }

      const initIssued = Number(job.pureGoldIssued || job.fineGoldIssued || 0);
      job.currentStage = 2;
      job.stage1MetalAdded = parseFloat((retWt - initIssued).toFixed(3));
      job.stage1Touch = tch;
      job.touchPurity = tch;
      job.grossWeight = retWt;
      job.netWeight = retWt;
      job.fineGoldReturned = fineRet;
      if (nextStageRole) job.karigar2Role = nextStageRole;

      job.stageChallans = job.stageChallans || [];
      job.stageChallans.push({
        challanNo: `CHL-${job.jobNo}-STG2`,
        stageNo: 2,
        fromKarigarId: senderKId,
        fromKarigarName: senderKName,
        toKarigarId: nextKarigarId || "",
        toKarigarName: nextKarigarName || "",
        stageRole: nextStageRole || "Setting",
        grossWeightSent: retWt,
        netWeightSent: retWt,
        touchPurity: tch,
        fineGoldEquivalent: fineRet,
        issuedDate: today,
        status: "Handed Over",
        remarks: remarks || "Stage 1 handover to Stage 2",
      } as any);
    } else if (targetStage === 3) {
      // Handover from Karigar 2 -> Karigar 3
      const senderKId = job.karigar2Id || job.karigarId;
      const senderKName = job.karigar2Name || job.karigarName;

      if (senderKId && fineRet > 0) {
        const k2 = await Karigar.findById(senderKId);
        if (k2) {
          k2.goldReturned = (k2.goldReturned || 0) + fineRet;
          k2.fineGoldBalance = (k2.fineGoldBalance || 0) - fineRet;
          await k2.save();
        }

        await LedgerEntry.create({
          date: today,
          voucher: `${job.jobNo}-STG2`,
          vno: job.jobNo,
          party: senderKName,
          account: "FINE GOLD HANDOVER A/C",
          particulars: `Stage 2 Making returned (${retWt}g @ ${tch}% = ${fineRet}g fine). Handed over to Karigar ${nextKarigarName || 'Stage 3'}`,
          debit: 0,
          credit: fineRet,
          balance: 0,
          voucherType: "Fine Gold Handover",
        });
      }

      if (nextKarigarId) {
        const k3 = await Karigar.findById(nextKarigarId);
        const k3Name = k3 ? k3.name : (nextKarigarName || "Karigar 3");
        if (k3) {
          k3.goldIssued = (k3.goldIssued || 0) + fineRet;
          k3.fineGoldBalance = (k3.fineGoldBalance || 0) + fineRet;
          k3.jobCount = (k3.jobCount || 0) + 1;
          await k3.save();
        }

        await LedgerEntry.create({
          date: today,
          voucher: `${job.jobNo}-STG3-ISS`,
          vno: job.jobNo,
          party: k3Name,
          account: "FINE GOLD ISSUE A/C",
          particulars: `Stage 3 Polishing received ${fineRet}g fine gold from Karigar ${senderKName} (Job #${job.jobNo})`,
          debit: fineRet,
          credit: 0,
          balance: fineRet,
          voucherType: "Fine Gold Issue",
        });

        job.karigar3Id = String(nextKarigarId);
        job.karigar3Name = k3Name;
      }

      const initIssued = Number(job.pureGoldIssued || job.fineGoldIssued || 0);
      const stg1Net = initIssued + (Number(job.stage1MetalAdded) || 0);
      job.currentStage = 3;
      job.stage2MetalAdded = parseFloat((retWt - stg1Net).toFixed(3));
      job.stage2Touch = tch;
      job.touchPurity = tch;
      job.grossWeight = retWt;
      job.netWeight = retWt;
      job.fineGoldReturned = fineRet;
      if (nextStageRole) job.karigar3Role = nextStageRole;

      job.stageChallans = job.stageChallans || [];
      job.stageChallans.push({
        challanNo: `CHL-${job.jobNo}-STG3`,
        stageNo: 3,
        fromKarigarId: senderKId,
        fromKarigarName: senderKName,
        toKarigarId: nextKarigarId || "",
        toKarigarName: nextKarigarName || "",
        stageRole: nextStageRole || "Polishing",
        grossWeightSent: retWt,
        netWeightSent: retWt,
        touchPurity: tch,
        fineGoldEquivalent: fineRet,
        issuedDate: today,
        status: "Handed Over",
        remarks: remarks || "Stage 2 handover to Stage 3",
      } as any);
    }

    await job.save();
    await syncJobworkLedgerEntries(job);

    res.json({ message: `Jobwork stage updated to Step ${targetStage}`, job });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/jobworks/:id/complete-and-restock (Finish item & restock to inventory vault)
export const completeAndRestockJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      tagNo,
      itemName,
      category,
      grossWeight,
      lessWeight,
      netWeight,
      touchPurity,
      wastageGms,
      labourRate,
      labourOn,
      ratePerGram,
      scrapWeight,
      scrapPurity,
      warehouse,
      locationId,
      remark,
    } = req.body;

    const idStr = String(id);
    let job = await Jobwork.findById(idStr);
    if (!job) {
      job = await Jobwork.findOne({ jobNo: idStr });
    }
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const gr = Number(grossWeight) || 0;
    const less = Number(lessWeight) || 0;
    const net = Number(netWeight) || Math.max(0, gr - less);
    const tunch = touchPurity !== undefined && touchPurity !== null && Number(touchPurity) > 0
      ? Number(touchPurity)
      : (job.touchPurity || (job.targetPurity ? parsePurityValue(job.targetPurity, job.itemName) : parsePurityValue(job.itemName)));
    const wstg = Number(wastageGms) || 0;
    const lbrRate = Number(labourRate) || 0;
    const goldRate = Number(ratePerGram) > 0 ? Number(ratePerGram) : 0;

    const fineReturned = parseFloat(((net * (tunch + wstg)) / 100).toFixed(3));
    const scrpWt = Number(scrapWeight) || 0;
    const scrpTunch = scrapPurity !== undefined && scrapPurity !== null && Number(scrapPurity) > 0 ? Number(scrapPurity) : tunch;
    const fineScrapReturned = parseFloat(((scrpWt * scrpTunch) / 100).toFixed(3));

    const totalFineCredited = fineReturned + fineScrapReturned;

    // 1. Create Finished Item Inventory Lot (Restock to Vault)
    const lotCode = tagNo || `TAG-${job.jobNo}-${Date.now().toString().slice(-4)}`;
    const lineLabour = (labourOn || "Wt") === "Pc" ? lbrRate : net * lbrRate;
    const totalItemValue = Math.round(net * goldRate + lineLabour);

    const activeKarigarId = job.karigar3Id || job.karigar2Id || job.karigarId;
    const activeKarigarName = job.karigar3Name || job.karigar2Name || job.karigarName;

    const newInventoryLot = await InventoryLot.create({
      tenantId: "default-tenant",
      lot: lotCode,
      sku: lotCode,
      barcode: lotCode,
      itemName: itemName || job.itemName,
      category: category || "Gold Jewellery",
      metal: "Gold",
      purity: `${tunch}%`,
      stamp: `${tunch}%`,
      tunch,
      wstg,
      grossWeight: gr,
      weight: net,
      lessWeight: less,
      goldFineWeight: fineReturned,
      ratePerGram: goldRate,
      labourRate: lbrRate,
      labourOn: labourOn || "Wt",
      pieces: 0,
      openingQuantity: 1,
      openingGrossWeight: gr,
      openingNetWeight: net,
      currentGrossWeight: 0,
      currentNetWeight: 0,
      currentStockValue: 0,
      openingValue: totalItemValue,
      status: "In Vault",
      warehouse: warehouse || "",
      locationId: locationId || (warehouse ? String(warehouse).toUpperCase().replace(/\s+/g, "_") : ""),
      remark: remark || `Finished Item Restocked from Karigar ${activeKarigarName} (Job #${job.jobNo})`,
    });

    // 2. Record Stock Movement
    await InventoryService.recordMovement({
      tenantId: "default-tenant",
      productId: String(newInventoryLot._id),
      movementType: "KARIGAR_RESTOCK",
      referenceType: "JOBWORK",
      referenceId: job.jobNo,
      quantity: 1,
      grossWeight: gr,
      netWeight: net,
      tunch: Number(tunch) || 91.6,
      goldFineWeight: fineReturned,
      rate: goldRate,
      totalValue: totalItemValue,
      locationId: locationId || (warehouse ? String(warehouse).toUpperCase().replace(/\s+/g, "_") : ""),
      locationName: warehouse || "",
      remarks: `Restocked finished item Tag #${lotCode} from Karigar ${activeKarigarName}`,
    });

    // 3. Update Karigar Khata & Balance
    const karigar = await Karigar.findById(activeKarigarId);
    if (karigar) {
      karigar.goldReturned = (karigar.goldReturned || 0) + fineReturned;
      karigar.fineGoldBalance = (karigar.fineGoldBalance || 0) - totalFineCredited;

      if (lineLabour > 0) {
        karigar.cashBalance = (karigar.cashBalance || 0) - lineLabour;
      }
      await karigar.save();

      // Ledger Entry for Fine Returned
      await LedgerEntry.create({
        date: new Date().toISOString().split("T")[0],
        voucher: `JOB-RET-${job.jobNo}`,
        vno: lotCode,
        party: activeKarigarName,
        account: "FINE GOLD RECEIVE A/C",
        particulars: `Finished Goods (${fineReturned}g) & Scrap (${fineScrapReturned}g) received for Job #${job.jobNo}. Restocked Tag #${lotCode}`,
        debit: 0,
        credit: totalFineCredited,
        balance: karigar.fineGoldBalance,
        voucherType: "Fine Gold Receive",
      });

      // Ledger Entry for Labour Payable
      if (lineLabour > 0) {
        await LedgerEntry.create({
          date: new Date().toISOString().split("T")[0],
          voucher: `JOB-LBR-${job.jobNo}`,
          vno: lotCode,
          party: karigar.name,
          account: "KARIGAR LABOUR PAYABLE",
          particulars: `Labour charges credited for Jobwork ${job.jobNo} (${net}g @ ₹${lbrRate}/${labourOn || 'g'})`,
          debit: 0,
          credit: lineLabour,
          balance: lineLabour,
          voucherType: "Labour Credit",
        });
      }
    }

    // 4. Update Jobwork Record
    job.status = "Completed & Restocked";
    job.currentStage = 4;
    job.pieces = 1;
    job.grossWeight = gr;
    job.lessWeight = less;
    job.netWeight = net;
    job.touchPurity = tunch;
    job.fineGoldReturned = fineReturned;
    job.wastage = wstg;
    job.returnedScrapWeight = scrpWt;
    job.returnedScrapPurity = scrpTunch;
    job.returnDate = new Date().toISOString().split("T")[0];
    job.savedLotId = String(newInventoryLot._id);
    job.originalGoldLeftWithKarigar = Math.max(0, (job.pureGoldIssued || job.fineGoldIssued || 0) - totalFineCredited);

    await job.save();
    await syncJobworkLedgerEntries(job);

    res.json({
      message: `Jobwork ${job.jobNo} completed successfully! Item restocked to inventory vault under Tag #${lotCode}`,
      jobwork: job,
      newInventoryLot,
    });
  } catch (error) {
    console.error("[completeAndRestockJobwork Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// ============================================================================
// REAL-TIME JEWELLERY-KARIGAR MATERIAL ACCOUNTING WORKFLOW CONTROLLERS
// ============================================================================

// 1. Issue Pure Gold to Karigar 1 (POST /api/jobworks/issue)
export const issueJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      tenantId = "default-tenant",
      sourceLotId,
      karigarId,
      karigarName,
      itemName,
      targetPurity = "24K (99.5%)",
      pureGoldIssued,
      expectedDate = "",
      remarks = "",
    } = req.body;

    if (!karigarId || !pureGoldIssued || Number(pureGoldIssued) <= 0) {
      res.status(400).json({ error: "karigarId and valid pureGoldIssued (grams) are required" });
      return;
    }

    let karigar = await Karigar.findById(karigarId);
    if (!karigar) {
      karigar = await Karigar.findOne({ $or: [{ code: karigarId }, { name: karigarName }] });
    }
    if (!karigar) {
      res.status(404).json({ error: "Karigar profile not found" });
      return;
    }

    const issuedWt = Number(pureGoldIssued);
    let lot = null;

    if (sourceLotId) {
      lot = await InventoryLot.findById(sourceLotId);
      if (!lot) {
        lot = await InventoryLot.findOne({ $or: [{ lot: sourceLotId }, { sku: sourceLotId }, { barcode: sourceLotId }] });
      }
      if (lot) {
        await InventoryService.recordMovement({
          tenantId: lot.tenantId || tenantId,
          productId: String(lot._id),
          movementType: "KARIGAR_ISSUE",
          referenceType: "JOBWORK",
          referenceId: lot.lot,
          quantity: 0,
          grossWeight: issuedWt,
          netWeight: issuedWt,
          rate: lot.ratePerGram || 0,
          totalValue: (lot.ratePerGram || 0) * issuedWt,
          locationId: lot.locationId || "MAIN_VAULT",
          locationName: lot.warehouse || "HQ Vault",
          remarks: `Pure gold issued to Karigar ${karigar.name} (${issuedWt}g)`,
          allowNegativeStock: true,
        });
      }
    }

    const count = await Jobwork.countDocuments();
    const jobNo = `JOB-${String(count + 1).padStart(3, "0")}`;
    const todayStr = new Date().toISOString().split("T")[0];

    const initialStage: IJobStage = {
      stageNo: 1,
      stageName: "Casting & Moulding",
      karigarId: String(karigar._id),
      karigarName: karigar.name,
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
      remarks: remarks || "Job initialized at Stage 1",
    };

    const newJob = await Jobwork.create({
      tenantId,
      jobNo,
      karigarId: String(karigar._id),
      karigarName: karigar.name,
      karigar1Role: "Casting & Moulding",
      itemName: itemName || "Custom Gold Ornament",
      targetPurity,
      fineGoldIssued: issuedWt,
      pureGoldIssued: issuedWt,
      issueDate: todayStr,
      expectedDate,
      status: "Issued / In Production",
      currentStage: 1,
      sourceLotId: lot ? String(lot._id) : "",
      currentKarigarId: String(karigar._id),
      currentKarigarName: karigar.name,
      currentJobMaterialGross: issuedWt,
      currentJobMaterialFine: issuedWt,
      stages: [initialStage],
      reconciliation: {
        issuedFine: issuedWt,
        netAddedFine: 0,
        netSubtractedFine: 0,
        expectedFinalFine: issuedWt,
        actualFinalFine: 0,
        varianceFine: 0,
        reconciled: false,
        notes: "Jobwork in production",
      },
    });

    // Update Karigar 1 Job Material Balance (+issuedWt) & Fine Gold Khata (+issuedWt)
    await recordKarigarLedgerEntry({
      tenantId,
      karigarId: String(karigar._id),
      karigarName: karigar.name,
      jobId: String(newJob._id),
      jobNumber: jobNo,
      voucherNo: `VCH-ISS-${jobNo}`,
      transactionType: "ISSUE_TO_KARIGAR",
      direction: "DEBIT",
      grossWeight: issuedWt,
      fineWeight: issuedWt,
      quantity: issuedWt,
      khataDelta: issuedWt,
      jobMaterialDelta: issuedWt,
      description: `Issued ${issuedWt}g pure gold for Job ${jobNo} (${itemName || 'Ornaments'})`,
    });

    res.status(201).json({
      message: "Jobwork created and metal issued to Karigar successfully",
      jobwork: newJob,
    });
  } catch (error) {
    console.error("[issueJobwork Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// 2. Add Metal during active stage (POST /api/jobworks/:id/add-metal)
export const addMetalToJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { stageNo = 1, weight, tunch = 99.5, metalType = "Gold", remarks = "" } = req.body;

    const addedWt = Number(weight);
    if (!addedWt || addedWt <= 0) {
      res.status(400).json({ error: "Valid positive weight is required" });
      return;
    }

    const job = await Jobwork.findById(id);
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const currentStageObj = job.stages?.find((s) => s.stageNo === Number(stageNo) && s.status === "ACTIVE") || job.stages?.[job.stages.length - 1];
    if (!currentStageObj) {
      res.status(400).json({ error: "No active stage found for this job" });
      return;
    }

    currentStageObj.addedWeight = parseFloat(((currentStageObj.addedWeight || 0) + addedWt).toFixed(3));
    job.currentJobMaterialGross = parseFloat(((job.currentJobMaterialGross || 0) + addedWt).toFixed(3));
    await job.save();

    const activeKarigarId = currentStageObj.karigarId || job.karigarId;
    const activeKarigarName = currentStageObj.karigarName || job.karigarName;
    const addedFine = parseFloat(((addedWt * Number(tunch)) / 100).toFixed(3));

    await recordKarigarLedgerEntry({
      tenantId: job.tenantId,
      karigarId: activeKarigarId,
      karigarName: activeKarigarName,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: `VCH-ADD-${job.jobNo}-STG${stageNo}`,
      transactionType: "METAL_ADDED",
      direction: "CREDIT",
      metalType: metalType as any,
      grossWeight: addedWt,
      fineWeight: addedFine,
      tunch,
      quantity: addedWt,
      khataDelta: -addedFine,
      jobMaterialDelta: addedWt,
      description: `Added ${addedWt}g metal in Job ${job.jobNo} Stage ${stageNo} (${remarks || 'Alloy/Metal Add'})`,
    });

    res.json({ message: `Added ${addedWt}g metal to Stage ${stageNo}`, jobwork: job });
  } catch (error) {
    console.error("[addMetalToJob Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// 3. Subtract Metal during active stage (POST /api/jobworks/:id/subtract-metal)
export const subtractMetalFromJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { stageNo = 1, weight, tunch = 99.5, metalType = "Gold", remarks = "" } = req.body;

    const subWt = Number(weight);
    if (!subWt || subWt <= 0) {
      res.status(400).json({ error: "Valid positive weight is required" });
      return;
    }

    const job = await Jobwork.findById(id);
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const currentStageObj = job.stages?.find((s) => s.stageNo === Number(stageNo) && s.status === "ACTIVE") || job.stages?.[job.stages.length - 1];
    if (!currentStageObj) {
      res.status(400).json({ error: "No active stage found for this job" });
      return;
    }

    currentStageObj.subtractedWeight = parseFloat(((currentStageObj.subtractedWeight || 0) + subWt).toFixed(3));
    job.currentJobMaterialGross = parseFloat(Math.max(0, (job.currentJobMaterialGross || 0) - subWt).toFixed(3));
    await job.save();

    const activeKarigarId = currentStageObj.karigarId || job.karigarId;
    const activeKarigarName = currentStageObj.karigarName || job.karigarName;

    await recordKarigarLedgerEntry({
      tenantId: job.tenantId,
      karigarId: activeKarigarId,
      karigarName: activeKarigarName,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: `VCH-SUB-${job.jobNo}-STG${stageNo}`,
      transactionType: "METAL_SUBTRACTED",
      direction: "DEBIT",
      metalType: metalType as any,
      grossWeight: subWt,
      fineWeight: (subWt * tunch) / 100,
      tunch,
      quantity: -subWt,
      khataDelta: 0,
      jobMaterialDelta: -subWt,
      description: `Subtracted ${subWt}g metal in Job ${job.jobNo} Stage ${stageNo} (${remarks || 'Scrap/Retention'})`,
    });

    res.json({ message: `Subtracted ${subWt}g metal from Stage ${stageNo}`, jobwork: job });
  } catch (error) {
    console.error("[subtractMetalFromJob Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// 4. Inter-Karigar Handover (POST /api/jobworks/:id/handover)
export const handoverJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      currentStageNo = 1,
      forwardedWeight,
      nextKarigarId,
      nextKarigarName,
      nextStageRole = "Setting & Stone Work",
      remarks = "",
    } = req.body;

    const fwdWt = Number(forwardedWeight);
    if (!fwdWt || fwdWt <= 0 || (!nextKarigarId && !nextKarigarName)) {
      res.status(400).json({ error: "forwardedWeight and nextKarigarId/nextKarigarName are required" });
      return;
    }

    const idStr = String(id).trim();
    let job = null;
    if (idStr.match(/^[0-9a-fA-F]{24}$/)) {
      job = await Jobwork.findById(idStr);
    }
    if (!job) {
      job = await Jobwork.findOne({ jobNo: idStr });
    }
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    // Resolve tunch: user-provided -> job touchPurity -> job targetPurity -> item name check
    const userTunch = req.body.tunch ?? req.body.touchPurity;
    let resolvedTunch = Number(userTunch);
    if (!resolvedTunch || isNaN(resolvedTunch) || resolvedTunch <= 0) {
      resolvedTunch = Number(job.touchPurity) || (job.targetPurity ? parsePurityValue(job.targetPurity, job.itemName) : ((job as any).purity ? parsePurityValue((job as any).purity, job.itemName) : 0));
    }
    if (!resolvedTunch || isNaN(resolvedTunch) || resolvedTunch <= 0) {
      resolvedTunch = parsePurityValue(job.itemName);
    }

    if (!job.stages || job.stages.length === 0) {
      const initIssued = Number(job.pureGoldIssued || job.fineGoldIssued || job.grossWeight || 0);
      job.stages = [
        {
          stageNo: job.currentStage || 1,
          stageName: job.karigar1Role || "Casting & Moulding",
          karigarId: String(job.currentKarigarId || job.karigarId || ""),
          karigarName: job.currentKarigarName || job.karigarName || "Karigar 1",
          receivedWeight: initIssued,
          addedWeight: 0,
          subtractedWeight: 0,
          lossWeight: 0,
          forwardedWeight: 0,
          tunch: resolvedTunch,
          fineGoldForwarded: 0,
          khataImpact: 0,
          receivedAt: new Date().toISOString(),
          status: "ACTIVE",
        },
      ];
    }

    const currentStageObj = job.stages.find((s) => s.stageNo === Number(currentStageNo) && s.status === "ACTIVE") || job.stages[job.stages.length - 1];
    if (!currentStageObj) {
      res.status(400).json({ error: "Active stage not found for handover" });
      return;
    }

    const senderKarigarId = currentStageObj.karigarId;
    const senderKarigarName = currentStageObj.karigarName;

    let receiverKarigar = null;
    if (nextKarigarId) {
      receiverKarigar = (await Karigar.findById(nextKarigarId)) || (await Karigar.findOne({ code: nextKarigarId }));
    }
    if (!receiverKarigar && nextKarigarName) {
      receiverKarigar = await Karigar.findOne({ name: nextKarigarName });
    }
    const receiverKarigarName = receiverKarigar ? receiverKarigar.name : (nextKarigarName || "Next Karigar");
    const receiverKarigarIdStr = receiverKarigar ? String(receiverKarigar._id) : (nextKarigarId || "");

    // Khata Impact = forwardedWeight - receivedWeight
    const recWt = currentStageObj.receivedWeight || 0;
    const khataImpact = parseFloat((fwdWt - recWt).toFixed(3));

    // Update current stage
    currentStageObj.forwardedWeight = fwdWt;
    currentStageObj.tunch = resolvedTunch;
    currentStageObj.fineGoldForwarded = parseFloat(((fwdWt * resolvedTunch) / 100).toFixed(3));
    currentStageObj.khataImpact = khataImpact;
    currentStageObj.forwardedAt = new Date().toISOString();
    currentStageObj.status = "COMPLETED";

    const fineFwd = currentStageObj.fineGoldForwarded;

    // 1. Update Sender Karigar (Khata credited by -fineFwd, jobMaterial dropped by -recWt)
    await recordKarigarLedgerEntry({
      tenantId: job.tenantId,
      karigarId: senderKarigarId,
      karigarName: senderKarigarName,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: `VCH-HND-OUT-${job.jobNo}-STG${currentStageNo}`,
      transactionType: "HANDOVER_FROM_KARIGAR",
      direction: "CREDIT",
      grossWeight: fwdWt,
      fineWeight: fineFwd,
      tunch: resolvedTunch,
      quantity: fwdWt,
      khataDelta: -fineFwd,
      jobMaterialDelta: -recWt,
      description: `Handed over Job ${job.jobNo} Stage ${currentStageNo} (${fwdWt}g @ ${resolvedTunch}% = ${fineFwd}g fine) to ${receiverKarigarName}`,
    });

    // 2. Update Receiver Karigar (Khata debited by +fineFwd, jobMaterial += fwdWt)
    await recordKarigarLedgerEntry({
      tenantId: job.tenantId,
      karigarId: receiverKarigarIdStr,
      karigarName: receiverKarigarName,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: `VCH-HND-IN-${job.jobNo}-STG${Number(currentStageNo) + 1}`,
      transactionType: "HANDOVER_TO_KARIGAR",
      direction: "DEBIT",
      grossWeight: fwdWt,
      fineWeight: fineFwd,
      tunch: resolvedTunch,
      quantity: fwdWt,
      khataDelta: fineFwd,
      jobMaterialDelta: fwdWt,
      description: `Received Job ${job.jobNo} Stage ${Number(currentStageNo) + 1} (${fwdWt}g @ ${resolvedTunch}% = ${fineFwd}g fine) from ${senderKarigarName}`,
    });

    // 3. Create next stage in Jobwork
    const nextStageNo = Number(currentStageNo) + 1;
    const nextStageObj: IJobStage = {
      stageNo: nextStageNo,
      stageName: nextStageRole,
      karigarId: receiverKarigarIdStr,
      karigarName: receiverKarigarName,
      receivedWeight: fwdWt,
      addedWeight: 0,
      subtractedWeight: 0,
      lossWeight: 0,
      forwardedWeight: 0,
      tunch: resolvedTunch,
      fineGoldForwarded: 0,
      khataImpact: 0,
      receivedAt: new Date().toISOString(),
      status: "ACTIVE",
      remarks: remarks || `Handed over from ${senderKarigarName}`,
    };

    job.currentStage = nextStageNo;
    job.currentKarigarId = receiverKarigarIdStr;
    job.currentKarigarName = receiverKarigarName;
    job.currentJobMaterialGross = fwdWt;
    job.stages = job.stages || [];
    job.stages.push(nextStageObj);

    if (nextStageNo === 2) {
      job.karigar2Id = receiverKarigarIdStr;
      job.karigar2Name = receiverKarigarName;
      job.karigar2Role = nextStageRole;
      job.stage1MetalAdded = parseFloat((fwdWt - recWt).toFixed(3));
      job.stage1Touch = resolvedTunch;
      job.touchPurity = resolvedTunch;
      job.netWeight = fwdWt;
      job.fineGoldReturned = fineFwd;
    } else if (nextStageNo === 3) {
      job.karigar3Id = receiverKarigarIdStr;
      job.karigar3Name = receiverKarigarName;
      job.karigar3Role = nextStageRole;
      job.stage2MetalAdded = parseFloat((fwdWt - recWt).toFixed(3));
      job.stage2Touch = resolvedTunch;
      job.touchPurity = resolvedTunch;
      job.netWeight = fwdWt;
      job.fineGoldReturned = fineFwd;
    }

    job.stageChallans = job.stageChallans || [];
    job.stageChallans.push({
      challanNo: `CHL-${job.jobNo}-STG${nextStageNo}`,
      stageNo: currentStageNo,
      fromKarigarId: senderKarigarId,
      fromKarigarName: senderKarigarName,
      toKarigarId: receiverKarigarIdStr,
      toKarigarName: receiverKarigarName,
      stageRole: nextStageRole,
      grossWeightSent: fwdWt,
      netWeightSent: fwdWt,
      touchPurity: resolvedTunch,
      fineGoldEquivalent: (fwdWt * resolvedTunch) / 100,
      issuedDate: new Date().toISOString().split("T")[0],
      status: "Handed Over",
      remarks: remarks || "Inter-Karigar stage handover",
    } as any);

    await job.save();
    await syncJobworkLedgerEntries(job);

    res.json({
      message: `Job ${job.jobNo} handed over to ${receiverKarigarName} (Stage ${nextStageNo})`,
      jobwork: job,
    });
  } catch (error) {
    console.error("[handoverJobwork Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// 5. Final Vault Receipt (POST /api/jobworks/:id/receive-vault)
export const receiveJobworkToVault = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      finalWeight,
      tagNo,
      itemName,
      category = "Gold Jewellery",
      warehouse = "",
      locationId = "",
      remarks = "",
    } = req.body;

    const fWt = Number(finalWeight);
    if (!fWt || fWt <= 0) {
      res.status(400).json({ error: "Valid finalWeight is required" });
      return;
    }

    const idStr = String(id).trim();
    let job = null;
    if (idStr.match(/^[0-9a-fA-F]{24}$/)) {
      job = await Jobwork.findById(idStr);
    }
    if (!job) {
      job = await Jobwork.findOne({ jobNo: idStr });
    }
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    // Resolve tunch: user-provided -> job touchPurity -> job targetPurity -> item name check
    const userTunch = req.body.tunch ?? req.body.touchPurity;
    let resolvedTunch = Number(userTunch);
    if (!resolvedTunch || isNaN(resolvedTunch) || resolvedTunch <= 0) {
      resolvedTunch = Number(job.touchPurity) || (job.targetPurity ? parsePurityValue(job.targetPurity, job.itemName) : ((job as any).purity ? parsePurityValue((job as any).purity, job.itemName) : 0));
    }
    if (!resolvedTunch || isNaN(resolvedTunch) || resolvedTunch <= 0) {
      resolvedTunch = parsePurityValue(job.itemName);
    }

    if (!job.stages || job.stages.length === 0) {
      const initIssued = Number(job.pureGoldIssued || job.fineGoldIssued || job.grossWeight || 0);
      job.stages = [
        {
          stageNo: job.currentStage || 1,
          stageName: job.karigar1Role || "Polishing & Hallmarking",
          karigarId: String(job.currentKarigarId || job.karigarId || ""),
          karigarName: job.currentKarigarName || job.karigarName || "Karigar",
          receivedWeight: initIssued,
          addedWeight: 0,
          subtractedWeight: 0,
          lossWeight: 0,
          forwardedWeight: 0,
          tunch: resolvedTunch,
          fineGoldForwarded: 0,
          khataImpact: 0,
          receivedAt: new Date().toISOString(),
          status: "ACTIVE",
        },
      ];
    }

    const currentStageObj = job.stages.find((s) => s.status === "ACTIVE") || job.stages[job.stages.length - 1];
    if (!currentStageObj) {
      res.status(400).json({ error: "No active stage found for vault receipt" });
      return;
    }

    const lastKarigarId = currentStageObj.karigarId || job.currentKarigarId || job.karigarId;
    const lastKarigarName = currentStageObj.karigarName || job.currentKarigarName || job.karigarName;

    const recWt = currentStageObj.receivedWeight || 0;
    const khataImpact = parseFloat((fWt - recWt).toFixed(3));

    currentStageObj.forwardedWeight = fWt;
    currentStageObj.tunch = resolvedTunch;
    currentStageObj.fineGoldForwarded = parseFloat(((fWt * resolvedTunch) / 100).toFixed(3));
    currentStageObj.khataImpact = khataImpact;
    currentStageObj.forwardedAt = new Date().toISOString();
    currentStageObj.status = "COMPLETED";

    const fineVaultFwd = currentStageObj.fineGoldForwarded;

    // 1. Update Last Karigar (jobMaterial dropped to 0, khata credited by -fineVaultFwd)
    await recordKarigarLedgerEntry({
      tenantId: job.tenantId,
      karigarId: lastKarigarId,
      karigarName: lastKarigarName,
      jobId: String(job._id),
      jobNumber: job.jobNo,
      voucherNo: `VCH-VLT-${job.jobNo}`,
      transactionType: "VAULT_RECEIPT",
      direction: "CREDIT",
      grossWeight: fWt,
      fineWeight: fineVaultFwd,
      tunch: resolvedTunch,
      quantity: fWt,
      khataDelta: -fineVaultFwd,
      jobMaterialDelta: -recWt,
      description: `Job ${job.jobNo} finished & received into Vault (${fWt}g @ ${resolvedTunch}% = ${fineVaultFwd}g fine).`,
    });

    // 2. Restock finished item into Vault (InventoryLot)
    const lotCode = tagNo || `TAG-${job.jobNo}-${Date.now().toString().slice(-4)}`;
    const goldRate = Number(req.body.ratePerGram) > 0 ? Number(req.body.ratePerGram) : 0;
    const totalItemValue = Math.round(fWt * goldRate);

    const newInventoryLot = await InventoryLot.create({
      tenantId: job.tenantId || "default-tenant",
      lot: lotCode,
      sku: lotCode,
      barcode: lotCode,
      itemName: itemName || job.itemName,
      category,
      metal: "Gold",
      purity: `${resolvedTunch}%`,
      stamp: `${resolvedTunch}%`,
      tunch: resolvedTunch,
      grossWeight: fWt,
      weight: fWt,
      lessWeight: 0,
      goldFineWeight: currentStageObj.fineGoldForwarded,
      ratePerGram: goldRate,
      openingQuantity: 1,
      openingGrossWeight: fWt,
      openingNetWeight: fWt,
      status: "In Vault",
      warehouse,
      locationId,
      remark: remarks || `Finished Item received from Karigar ${lastKarigarName} (Job #${job.jobNo})`,
    });

    await InventoryService.recordMovement({
      tenantId: job.tenantId || "default-tenant",
      productId: String(newInventoryLot._id),
      movementType: "KARIGAR_RESTOCK",
      referenceType: "JOBWORK",
      referenceId: job.jobNo,
      quantity: 1,
      grossWeight: fWt,
      netWeight: fWt,
      tunch: resolvedTunch,
      goldFineWeight: currentStageObj?.fineGoldForwarded || (fWt * resolvedTunch) / 100,
      rate: goldRate,
      totalValue: totalItemValue,
      locationId,
      locationName: warehouse,
      remarks: `Restocked Tag #${lotCode} (${fWt}g) from Karigar ${lastKarigarName}`,
    });

    // 3. Compute Gold Reconciliation for this Job
    const issuedFine = job.pureGoldIssued || job.fineGoldIssued || 0;
    const totalNetKhataImpact = (job.stages || []).reduce((acc, s) => acc + (s.khataImpact || 0), 0);
    const expectedFinalFine = parseFloat((issuedFine + totalNetKhataImpact).toFixed(3));
    const actualFinalFine = fWt;
    const varianceFine = parseFloat((actualFinalFine - expectedFinalFine).toFixed(3));

    job.status = "COMPLETED";
    job.currentStage = 4;
    job.grossWeight = fWt;
    job.netWeight = fWt;
    job.touchPurity = resolvedTunch;
    job.fineGoldReturned = currentStageObj.fineGoldForwarded;
    job.savedLotId = String(newInventoryLot._id);
    job.returnDate = new Date().toISOString().split("T")[0];
    job.currentJobMaterialGross = 0;

    job.reconciliation = {
      issuedFine,
      netAddedFine: totalNetKhataImpact > 0 ? totalNetKhataImpact : 0,
      netSubtractedFine: totalNetKhataImpact < 0 ? Math.abs(totalNetKhataImpact) : 0,
      expectedFinalFine,
      actualFinalFine,
      varianceFine,
      reconciled: Math.abs(varianceFine) < 0.001,
      notes: `Vault received ${fWt}g. Total Karigar Khata net impact: ${totalNetKhataImpact >= 0 ? '+' : ''}${totalNetKhataImpact}g. Variance: ${varianceFine}g.`,
    };

    await job.save();
    await syncJobworkLedgerEntries(job);

    res.json({
      message: `Jobwork ${job.jobNo} completed and received into Vault under Tag #${lotCode}`,
      jobwork: job,
      inventoryLot: newInventoryLot,
      reconciliation: job.reconciliation,
    });
  } catch (error) {
    console.error("[receiveJobworkToVault Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// 6. Get Jobwork Reconciliation (GET /api/jobworks/reconciliation/:id)
export const getJobworkReconciliation = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    let job = await Jobwork.findById(id).lean();
    if (!job) {
      job = await Jobwork.findOne({ jobNo: id }).lean();
    }
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const ledgerEntries = await KarigarMetalLedger.find({
      $or: [{ jobId: String(job._id) }, { jobNumber: job.jobNo }],
    })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      jobwork: job,
      stages: job.stages || [],
      reconciliation: job.reconciliation || {},
      auditLedger: ledgerEntries,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/jobworks/sync-all (Resync all jobworks ledger entries and karigar balances)
export const syncAllJobs = async (req: Request, res: Response): Promise<void> => {
  try {
    const jobs = await Jobwork.find();
    for (const j of jobs) {
      await syncJobworkLedgerEntries(j);
    }
    res.json({ message: `Successfully synchronized ${jobs.length} jobworks across universal and karigar ledgers.` });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

