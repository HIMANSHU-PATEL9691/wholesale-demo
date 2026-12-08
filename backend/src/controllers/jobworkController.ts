import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { InventoryService } from "../services/InventoryService";
import { LedgerService } from "../services/LedgerService";
import { SequenceService } from "../services/SequenceService";
import { parsePurityValue } from "../utils/purityUtils";
import {
  isUuid,
  toDec,
  decNum,
  roundCash,
  roundMetal,
  roundPurity,
  addDec,
  subDec,
  mulDec,
  divDec,
  maxDec,
  calcFineWeight,
  parseSafeDate,
  formatIsoDate,
} from "../utils/decimal";
import { serializeJobwork, serializeKarigar, serializeInventoryLot, serializeKarigarMetalLedger } from "../utils/serializer";

async function findKarigarForJob(tenantId: string, karigarId?: string | null, karigarName?: string | null, tx: DbClient = prisma) {
  if (karigarId) {
    const cleanId = String(karigarId).trim();
    if (isUuid(cleanId)) {
      const k = await tx.karigar.findFirst({ where: { id: cleanId, tenantId } });
      if (k) return k;
    }
    const byCode = await tx.karigar.findFirst({
      where: {
        tenantId,
        OR: [
          { code: { equals: cleanId, mode: "insensitive" } },
          { name: { equals: cleanId, mode: "insensitive" } },
        ],
      },
    });
    if (byCode) return byCode;
  }
  if (karigarName && String(karigarName).trim()) {
    return tx.karigar.findFirst({
      where: { tenantId, name: { equals: String(karigarName).trim(), mode: "insensitive" } },
    });
  }
  return null;
}

async function findJobByIdOrNo(tenantId: string, idOrNo: string, tx: DbClient = prisma) {
  const clean = String(idOrNo || "").trim();
  if (!clean) return null;
  if (isUuid(clean)) {
    const j = await tx.jobwork.findFirst({
      where: { id: clean, tenantId },
      include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
    });
    if (j) return j;
  }
  return tx.jobwork.findFirst({
    where: { tenantId, jobNo: clean },
    include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
  });
}

export async function recordKarigarLedgerEntry(
  params: {
    tenantId?: string;
    karigarId: string;
    karigarName: string;
    jobId?: string;
    jobNumber?: string;
    voucherNo: string;
    transactionType: string;
    direction: "CREDIT" | "DEBIT" | "NONE";
    metalType?: string;
    grossWeight?: number;
    fineWeight?: number;
    tunch?: number;
    quantity: number;
    khataDelta: number;
    jobMaterialDelta: number;
    description: string;
    createdBy?: string;
  },
  parentTx?: DbClient
) {
  const db = parentTx || prisma;
  const tenantId = await BootstrapService.resolveTenantId(params.tenantId, db);
  const karigar = await findKarigarForJob(tenantId, params.karigarId, params.karigarName, db);
  if (!karigar) {
    console.warn(`[recordKarigarLedgerEntry Warning] Karigar not found for ID "${params.karigarId}" / "${params.karigarName}".`);
    return null;
  }

  const prevKhata = toDec(karigar.fineGoldKhata);
  const prevJobMat = toDec(karigar.jobMaterialBalance);

  const newKhata = roundMetal(addDec(prevKhata, params.khataDelta));
  const newJobMat = maxDec(0, roundMetal(addDec(prevJobMat, params.jobMaterialDelta)));
  const fWeight = toDec(params.fineWeight || 0);

  let nextIssued = toDec(karigar.goldIssued);
  let nextReturned = toDec(karigar.goldReturned);
  if (params.direction === "DEBIT" && fWeight.gt(0)) {
    nextIssued = roundMetal(addDec(nextIssued, fWeight));
  } else if (params.direction === "CREDIT" && fWeight.gt(0)) {
    nextReturned = roundMetal(addDec(nextReturned, fWeight));
  }

  await db.karigar.update({
    where: { id: karigar.id },
    data: {
      goldIssued: nextIssued,
      goldReturned: nextReturned,
      fineGoldKhata: newKhata,
      jobMaterialBalance: newJobMat,
    },
  });

  const created = await db.karigarMetalLedger.create({
    data: {
      tenantId,
      karigarId: karigar.id,
      karigarName: karigar.name,
      jobId: params.jobId && isUuid(params.jobId) ? params.jobId : null,
      jobNumber: params.jobNumber || "",
      voucherNo: params.voucherNo,
      transactionType: params.transactionType,
      direction: params.direction,
      metalType: params.metalType || "Gold",
      grossWeight: roundMetal(params.grossWeight || 0),
      fineWeight: roundMetal(params.fineWeight || 0),
      tunch: roundPurity(params.tunch ?? 99.9),
      quantity: roundMetal(params.quantity || 0),
      previousKhataBalance: prevKhata,
      khataBalanceAfter: newKhata,
      previousJobMaterialBalance: prevJobMat,
      jobMaterialBalanceAfter: newJobMat,
      description: params.description,
      createdBy: params.createdBy || "System Admin",
    },
  });

  return serializeKarigarMetalLedger(created);
}

export async function syncJobworkLedgerEntries(job: any, parentTx?: DbClient): Promise<void> {
  const runner = async (tx: DbClient) => {
    const tenantId = await BootstrapService.resolveTenantId(job.tenantId, tx);
    const jobNo = job.jobNo;
    const jobIdStr = job.id;
    const itemName = job.itemName || "Custom Ornament";

    // Cleanly replace prior derived sync entries ONLY for this specific jobNo / jobId
    await tx.universalLedgerEntry.updateMany({
      where: {
        tenantId,
        isCancelled: false,
        referenceType: "JOBWORK",
        OR: [{ referenceNumber: jobNo }, { referenceId: jobIdStr }, { referenceId: jobNo }],
      },
      data: { isCancelled: true, cancelledAt: new Date(), status: "SUPERSEDED" },
    });

    await tx.karigarMetalLedger.updateMany({
      where: {
        tenantId,
        OR: [{ jobId: jobIdStr }, { jobNumber: jobNo }],
      },
      data: { isCancelled: true },
    });

    await tx.ledgerEntry.updateMany({
      where: {
        tenantId,
        isCancelled: false,
        OR: [{ voucher: { contains: jobNo } }, { vno: jobNo }, { sourceType: "JOBWORK_SYNC", sourceId: jobIdStr }],
      },
      data: { isCancelled: true, cancelledAt: new Date(), cancelledReason: `Re-synced Job #${jobNo}` },
    });

    const grossIssued = toDec(job.pureGoldIssued).gt(0)
      ? toDec(job.pureGoldIssued)
      : toDec(job.grossWeight).gt(0)
      ? toDec(job.grossWeight)
      : toDec(job.fineGoldIssued);
    const issueDate = job.issueDate ? parseSafeDate(job.issueDate).date : new Date();
    const today = new Date();

    const recordEvent = async (p: {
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
      if (!p.karigarName) return;
      const isCredit = p.direction === "CREDIT";
      const gWt = roundMetal(Math.abs(p.grossWeight));
      const fWt = roundMetal(Math.abs(p.fineWeight));
      const txDate = p.date || today;
      const inW = p.inWeight !== undefined ? toDec(p.inWeight) : isCredit ? gWt : toDec(0);
      const outW = p.outWeight !== undefined ? toDec(p.outWeight) : !isCredit ? gWt : toDec(0);
      const inF = inW.gt(0) ? fWt : toDec(0);
      const outF = outW.gt(0) ? fWt : toDec(0);

      await LedgerService.recordTransaction(
        {
          tenantId,
          module: "KARIGAR",
          subModule: "JOBWORK",
          transactionType: p.transactionType,
          transactionDate: txDate,
          referenceType: "JOBWORK",
          referenceId: jobNo,
          referenceNumber: jobNo,
          partyType: "Karigar",
          partyId: p.karigarId,
          partyName: p.karigarName,
          fromPartyName: p.fromKarigarName,
          toPartyName: p.toKarigarName,
          productName: itemName,
          grossWeight: decNum(gWt),
          netWeight: decNum(gWt),
          purity: p.touch,
          fineWeight: decNum(fWt),
          inQuantity: p.inQty || 0,
          outQuantity: p.outQty || 0,
          inWeight: decNum(inW),
          outWeight: decNum(outW),
          inFineWeight: decNum(inF),
          outFineWeight: decNum(outF),
          debitAmount: 0,
          creditAmount: 0,
          balanceWeight: p.balanceWeight !== undefined ? p.balanceWeight : decNum(gWt),
          performedBy: "System Admin",
          remarks: p.description,
          notes: p.description,
        },
        tx
      );

      if (isUuid(p.karigarId)) {
        await tx.karigarMetalLedger.create({
          data: {
            tenantId,
            karigarId: p.karigarId,
            karigarName: p.karigarName,
            jobId: jobIdStr,
            jobNumber: jobNo,
            voucherNo: p.voucherNo,
            transactionType: p.transactionType,
            direction: p.direction,
            grossWeight: gWt,
            fineWeight: fWt,
            tunch: roundPurity(p.touch),
            quantity: gWt,
            description: p.description,
            createdBy: "System Admin",
          },
        });
      }

      await tx.ledgerEntry.create({
        data: {
          tenantId,
          date: txDate,
          voucher: p.voucherNo,
          vno: jobNo,
          partyType: "KARIGAR",
          karigarId: isUuid(p.karigarId) ? p.karigarId : null,
          partyId: p.karigarId,
          party: p.karigarName,
          account: isCredit ? "FINE GOLD RECEIVE / ADDITION A/C" : "FINE GOLD ISSUE / DEDUCTION A/C",
          particulars: p.description,
          debit: toDec(0),
          credit: toDec(0),
          balance: toDec(0),
          metalType: "Gold",
          grossWeight: gWt,
          fineWeight: fWt,
          goldDebit: !isCredit ? fWt : toDec(0),
          goldCredit: isCredit ? fWt : toDec(0),
          goldBalance: fWt,
          voucherType: p.transactionType,
          sourceType: "JOBWORK_SYNC",
          sourceId: jobIdStr,
        },
      });
    };

    const stg1TouchForIssue = toDec(job.stage1Touch).gt(0)
      ? toDec(job.stage1Touch)
      : toDec(job.touchPurity).gt(0)
      ? toDec(job.touchPurity)
      : toDec(99.5);
    const issueFineWeight = toDec(job.fineGoldIssued).gt(0)
      ? roundMetal(job.fineGoldIssued)
      : calcFineWeight(grossIssued, stg1TouchForIssue, 0);

    if (grossIssued.gt(0) && job.karigarName) {
      await recordEvent({
        karigarId: String(job.karigarId || ""),
        karigarName: job.karigarName,
        fromKarigarName: "HQ Vault",
        toKarigarName: job.karigarName,
        transactionType: "ISSUE_TO_KARIGAR",
        direction: "DEBIT",
        voucherNo: `VCH-ISS-${jobNo}`,
        grossWeight: decNum(grossIssued),
        fineWeight: decNum(issueFineWeight),
        touch: decNum(stg1TouchForIssue),
        outQty: 1,
        inWeight: 0,
        outWeight: decNum(grossIssued),
        balanceWeight: decNum(grossIssued),
        description: `HQ Vault se ${decNum(grossIssued)}g gold (@ ${decNum(stg1TouchForIssue)}% = ${decNum(issueFineWeight)}g fine) Karigar ${job.karigarName} ko issue kiya (Jobwork ${jobNo} - ${itemName})`,
        date: issueDate,
      });
    }

    const stg1Added = toDec(job.stage1MetalAdded || 0);
    const stg1Touch = stg1TouchForIssue;
    const stg1Net = addDec(grossIssued, stg1Added);
    const stg1Fine = calcFineWeight(stg1Net, stg1Touch, 0);
    const fineChange1 = roundMetal(subDec(stg1Fine, issueFineWeight));

    if (!stg1Added.eq(0) && job.karigarName) {
      await recordEvent({
        karigarId: String(job.karigarId || ""),
        karigarName: job.karigarName,
        fromKarigarName: job.karigarName,
        toKarigarName: job.karigarName,
        transactionType: stg1Added.gt(0) ? "METAL_ADDED" : "METAL_DEDUCTED",
        direction: stg1Added.gt(0) ? "CREDIT" : "DEBIT",
        voucherNo: `${stg1Added.gt(0) ? "VCH-ADD" : "VCH-SUB"}-${jobNo}-STG1`,
        grossWeight: decNum(stg1Added.abs()),
        fineWeight: decNum(fineChange1.abs()),
        touch: decNum(stg1Touch),
        inWeight: stg1Added.gt(0) ? decNum(stg1Added) : 0,
        outWeight: stg1Added.lt(0) ? decNum(stg1Added.abs()) : 0,
        balanceWeight: decNum(stg1Net),
        description: `Karigar ${job.karigarName} Step 1 (${decNum(stg1Added)}g metal @ ${decNum(stg1Touch)}%)`,
      });
    }

    if (job.karigar2Name && (job.currentStage >= 2 || job.status === "Completed & Restocked" || job.status === "COMPLETED")) {
      await recordEvent({
        karigarId: String(job.karigarId || ""),
        karigarName: job.karigarName,
        fromKarigarName: job.karigarName,
        toKarigarName: job.karigar2Name,
        transactionType: "STAGE_HANDOVER",
        direction: "CREDIT",
        voucherNo: `VCH-HND-OUT-${jobNo}-STG1`,
        grossWeight: decNum(stg1Net),
        fineWeight: decNum(stg1Fine),
        touch: decNum(stg1Touch),
        inWeight: 0,
        outWeight: decNum(stg1Net),
        balanceWeight: decNum(stg1Net),
        description: `Stage 1 Handover: ${job.karigarName} -> ${job.karigar2Name} (${decNum(stg1Net)}g @ ${decNum(stg1Touch)}% = ${decNum(stg1Fine)}g fine)`,
      });

      await recordEvent({
        karigarId: String(job.karigar2Id || ""),
        karigarName: job.karigar2Name,
        fromKarigarName: job.karigarName,
        toKarigarName: job.karigar2Name,
        transactionType: "STAGE_RECEIPT",
        direction: "DEBIT",
        voucherNo: `VCH-HND-IN-${jobNo}-STG2`,
        grossWeight: decNum(stg1Net),
        fineWeight: decNum(stg1Fine),
        touch: decNum(stg1Touch),
        inWeight: decNum(stg1Net),
        outWeight: 0,
        balanceWeight: decNum(stg1Net),
        description: `Stage 2 Receipt: ${job.karigar2Name} received ${decNum(stg1Net)}g (@ ${decNum(stg1Touch)}% = ${decNum(stg1Fine)}g fine)`,
      });
    }

    const stg2Added = toDec(job.stage2MetalAdded || 0);
    const stg2Touch = toDec(job.stage2Touch).gt(0)
      ? toDec(job.stage2Touch)
      : toDec(parsePurityValue(job.targetPurity, job.itemName) || 91.6);
    const stg2Net = addDec(stg1Net, stg2Added);
    const stg2Fine = calcFineWeight(stg2Net, stg2Touch, 0);
    const stg1FineAtK2 = calcFineWeight(stg1Net, stg2Touch, 0);
    const fineChange2 = roundMetal(subDec(stg2Fine, stg1FineAtK2));

    if (!stg2Added.eq(0) && job.karigar2Name) {
      await recordEvent({
        karigarId: String(job.karigar2Id || ""),
        karigarName: job.karigar2Name,
        fromKarigarName: job.karigar2Name,
        toKarigarName: job.karigar2Name,
        transactionType: stg2Added.gt(0) ? "METAL_ADDED" : "METAL_DEDUCTED",
        direction: stg2Added.gt(0) ? "CREDIT" : "DEBIT",
        voucherNo: `${stg2Added.gt(0) ? "VCH-ADD" : "VCH-SUB"}-${jobNo}-STG2`,
        grossWeight: decNum(stg2Added.abs()),
        fineWeight: decNum(fineChange2.abs()),
        touch: decNum(stg2Touch),
        inWeight: stg2Added.gt(0) ? decNum(stg2Added) : 0,
        outWeight: stg2Added.lt(0) ? decNum(stg2Added.abs()) : 0,
        balanceWeight: decNum(stg2Net),
        description: `Karigar ${job.karigar2Name} Step 2 (${decNum(stg2Added)}g @ ${decNum(stg2Touch)}%)`,
      });
    }

    if (job.karigar3Name && (job.currentStage >= 3 || job.status === "Completed & Restocked" || job.status === "COMPLETED")) {
      await recordEvent({
        karigarId: String(job.karigar2Id || ""),
        karigarName: job.karigar2Name,
        fromKarigarName: job.karigar2Name,
        toKarigarName: job.karigar3Name,
        transactionType: "STAGE_HANDOVER",
        direction: "CREDIT",
        voucherNo: `VCH-HND-OUT-${jobNo}-STG2`,
        grossWeight: decNum(stg2Net),
        fineWeight: decNum(stg2Fine),
        touch: decNum(stg2Touch),
        inWeight: 0,
        outWeight: decNum(stg2Net),
        balanceWeight: decNum(stg2Net),
        description: `Stage 2 Handover: ${job.karigar2Name} -> ${job.karigar3Name} (${decNum(stg2Net)}g @ ${decNum(stg2Touch)}% = ${decNum(stg2Fine)}g fine)`,
      });

      await recordEvent({
        karigarId: String(job.karigar3Id || ""),
        karigarName: job.karigar3Name,
        fromKarigarName: job.karigar2Name,
        toKarigarName: job.karigar3Name,
        transactionType: "STAGE_RECEIPT",
        direction: "DEBIT",
        voucherNo: `VCH-HND-IN-${jobNo}-STG3`,
        grossWeight: decNum(stg2Net),
        fineWeight: decNum(stg2Fine),
        touch: decNum(stg2Touch),
        inWeight: decNum(stg2Net),
        outWeight: 0,
        balanceWeight: decNum(stg2Net),
        description: `Stage 3 Receipt: ${job.karigar3Name} received ${decNum(stg2Net)}g (@ ${decNum(stg2Touch)}% = ${decNum(stg2Fine)}g fine)`,
      });
    }

    const activeK3Name = job.karigar3Name || job.karigar2Name || job.karigarName;
    const activeK3Id = String(job.karigar3Id || job.karigar2Id || job.karigarId || "");
    const baseForStg3 = job.karigar3Name ? stg2Net : job.karigar2Name ? stg1Net : grossIssued;
    const stg3Added = toDec(job.stage3MetalAdded || 0);
    const stg3Touch = toDec(job.stage3Touch).gt(0)
      ? toDec(job.stage3Touch)
      : toDec(parsePurityValue(job.targetPurity, job.itemName) || 91.6);
    const stg3Net = toDec(job.netWeight).gt(0) ? toDec(job.netWeight) : addDec(baseForStg3, stg3Added);
    const stg3Fine = calcFineWeight(stg3Net, stg3Touch, 0);
    const baseFineAtStg3 = calcFineWeight(baseForStg3, stg3Touch, 0);
    const fineChange3 = roundMetal(subDec(stg3Fine, baseFineAtStg3));

    if (!stg3Added.eq(0) && activeK3Name) {
      await recordEvent({
        karigarId: activeK3Id,
        karigarName: activeK3Name,
        fromKarigarName: activeK3Name,
        toKarigarName: activeK3Name,
        transactionType: stg3Added.lt(0) ? "METAL_DEDUCTED" : "METAL_ADDED",
        direction: stg3Added.lt(0) ? "DEBIT" : "CREDIT",
        voucherNo: `${stg3Added.lt(0) ? "VCH-SUB" : "VCH-ADD"}-${jobNo}-STG3`,
        grossWeight: decNum(stg3Added.abs()),
        fineWeight: decNum(fineChange3.abs()),
        touch: decNum(stg3Touch),
        inWeight: stg3Added.gt(0) ? decNum(stg3Added) : 0,
        outWeight: stg3Added.lt(0) ? decNum(stg3Added.abs()) : 0,
        balanceWeight: decNum(stg3Net),
        description: `Karigar ${activeK3Name} Step 3 (${decNum(stg3Added)}g @ ${decNum(stg3Touch)}%)`,
      });
    }

    if ((job.status === "Completed & Restocked" || job.status === "COMPLETED") && activeK3Name) {
      await recordEvent({
        karigarId: activeK3Id,
        karigarName: activeK3Name,
        fromKarigarName: activeK3Name,
        toKarigarName: "HQ Vault",
        transactionType: "VAULT_RESTOCK",
        direction: "CREDIT",
        voucherNo: `VCH-VLT-${jobNo}`,
        grossWeight: decNum(stg3Net),
        fineWeight: decNum(stg3Fine),
        touch: decNum(stg3Touch),
        inQty: 1,
        outQty: 0,
        inWeight: decNum(stg3Net),
        outWeight: 0,
        balanceWeight: decNum(stg3Net),
        description: `Finished item Tag #${job.savedLotId || jobNo} restocked to Vault: ${decNum(stg3Net)}g (@ ${decNum(stg3Touch)}% = ${decNum(stg3Fine)}g fine)`,
      });
    }

    // Recompute Karigar balance totals for affected karigars within tenant
    const affectedKIds = Array.from(
      new Set([job.karigarId, job.karigar2Id, job.karigar3Id].filter((x) => x && isUuid(String(x))))
    ) as string[];

    if (affectedKIds.length > 0) {
      const [allJobs, allVch] = await Promise.all([
        tx.jobwork.findMany({ where: { tenantId, isCancelled: false } }),
        tx.karigarVoucher.findMany({ where: { tenantId, isCancelled: false } }),
      ]);

      for (const kId of affectedKIds) {
        const kDoc = await tx.karigar.findUnique({ where: { id: kId } });
        if (!kDoc) continue;

        let goldIssuedSum = toDec(0);
        let goldReturnedSum = toDec(0);
        let jobCountSum = 0;

        for (const j of allJobs) {
          const isK1 = j.karigarId === kId;
          const isK2 = j.karigar2Id === kId;
          const isK3 = j.karigar3Id === kId;

          if (isK1 || isK2 || isK3) jobCountSum += 1;

          const jGross = toDec(j.pureGoldIssued).gt(0) ? toDec(j.pureGoldIssued) : toDec(j.fineGoldIssued);
          const jFineIssued = toDec(j.fineGoldIssued).gt(0) ? toDec(j.fineGoldIssued) : toDec(j.pureGoldIssued);
          const jTgtTouch = toDec(j.touchPurity).gt(0) ? toDec(j.touchPurity) : toDec(99.5);

          const jStg1Net = addDec(jGross, j.stage1MetalAdded || 0);
          const jStg1Fine = calcFineWeight(jStg1Net, toDec(j.stage1Touch).gt(0) ? j.stage1Touch : jTgtTouch, 0);

          const jStg2Net = addDec(jStg1Net, j.stage2MetalAdded || 0);
          const jStg2Fine = calcFineWeight(jStg2Net, toDec(j.stage2Touch).gt(0) ? j.stage2Touch : jTgtTouch, 0);

          const jStg3Net = toDec(j.netWeight).gt(0) ? toDec(j.netWeight) : addDec(jStg2Net, j.stage3MetalAdded || 0);
          const jStg3Fine = calcFineWeight(jStg3Net, toDec(j.stage3Touch).gt(0) ? j.stage3Touch : jTgtTouch, 0);

          if (isK1) {
            goldIssuedSum = addDec(goldIssuedSum, jFineIssued);
            if (j.karigar2Id || j.karigar2Name || j.currentStage >= 2 || j.status === "Completed & Restocked" || j.status === "COMPLETED") {
              goldReturnedSum = addDec(goldReturnedSum, jStg1Fine);
            }
          }
          if (isK2) {
            goldIssuedSum = addDec(goldIssuedSum, jStg1Fine);
            if (j.karigar3Id || j.karigar3Name || j.currentStage >= 3 || j.status === "Completed & Restocked" || j.status === "COMPLETED") {
              goldReturnedSum = addDec(goldReturnedSum, jStg2Fine);
            }
          }
          if (isK3) {
            const hasK2 = Boolean(j.karigar2Id || j.karigar2Name);
            goldIssuedSum = addDec(goldIssuedSum, hasK2 ? jStg2Fine : jStg1Fine);
            if (j.status === "Completed & Restocked" || j.status === "COMPLETED" || j.returnDate) {
              goldReturnedSum = addDec(goldReturnedSum, jStg3Fine);
            }
          }
        }

        for (const v of allVch) {
          if (v.karigarId === kId) {
            if (v.voucherType === "ISSUE") goldIssuedSum = addDec(goldIssuedSum, v.totalFineGold);
            else if (v.voucherType === "RECEIVE") goldReturnedSum = addDec(goldReturnedSum, v.totalFineGold);
          }
        }

        const newBalance = roundMetal(addDec(kDoc.openingFineGold, subDec(goldIssuedSum, goldReturnedSum)));
        await tx.karigar.update({
          where: { id: kDoc.id },
          data: {
            goldIssued: roundMetal(goldIssuedSum),
            goldReturned: roundMetal(goldReturnedSum),
            fineGoldKhata: newBalance,
            jobMaterialBalance: maxDec(0, roundMetal(subDec(goldIssuedSum, goldReturnedSum))),
            jobCount: jobCountSum,
          },
        });
      }
    }
  };

  if (parentTx) return runner(parentTx);
  return prisma.$transaction(async (tx) => runner(tx), { timeout: 20000, maxWait: 5000 });
}

export const getJobworks = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const where: Prisma.JobworkWhereInput = { tenantId, isCancelled: false };

    if (req.user?.role === "KARIGAR" && req.user.karigarId) {
      const kId = req.user.karigarId;
      where.OR = [
        { karigarId: kId },
        { currentKarigarId: kId },
        { karigar2Id: kId },
        { karigar3Id: kId },
      ];
    }

    const jobworks = await prisma.jobwork.findMany({
      where,
      include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
      orderBy: { createdAt: "desc" },
    });

    res.json(jobworks.map(serializeJobwork));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const b = req.body;
    const { karigarId, karigarName } = b;

    if (!karigarId && !karigarName) {
      res.status(400).json({ error: "Karigar selection is required to issue jobwork" });
      return;
    }

    const created = await prisma.$transaction(
      async (tx) => {
        const karigar = await findKarigarForJob(tenantId, karigarId, karigarName, tx);
        if (!karigar) {
          throw new Error("Karigar profile not found. Please create a Karigar profile first.");
        }

        const jobNo = b.jobNo
          ? String(b.jobNo).trim()
          : await SequenceService.nextDocumentCode(tenantId, "JOB", 3, "-", tx);
        const { date: issueDate } = parseSafeDate(b.issueDate);
        const fineIssued = roundMetal(b.fineGoldIssued || b.pureGoldIssued || 0);

        const saved = await tx.jobwork.create({
          data: {
            tenantId,
            jobNo,
            karigarId: karigar.id,
            karigarName: karigar.name,
            karigar1Role: String(b.karigar1Role || "Casting & Moulding"),
            karigar1Instruction: String(b.karigar1Instruction || ""),
            karigar2Id: String(b.karigar2Id || ""),
            karigar2Name: String(b.karigar2Name || ""),
            karigar2Role: String(b.karigar2Role || "Setting & Stone Work"),
            karigar3Id: String(b.karigar3Id || ""),
            karigar3Name: String(b.karigar3Name || ""),
            karigar3Role: String(b.karigar3Role || "Polishing & Hallmarking"),
            purchaseOrderId: b.purchaseOrderId && isUuid(b.purchaseOrderId) ? b.purchaseOrderId : null,
            purchaseRefNo: String(b.purchaseRefNo || ""),
            targetPurity: String(b.targetPurity || "22K (91.6%)"),
            itemName: String(b.itemName || "Custom Gold Ornament"),
            fineGoldIssued: fineIssued,
            pureGoldIssued: roundMetal(b.pureGoldIssued || fineIssued),
            issueDate,
            expectedDate: String(b.expectedDate || ""),
            status: String(b.status || "Issued / In Production"),
            currentStage: Number(b.currentStage || 1),
            currentKarigarId: karigar.id,
            currentKarigarName: karigar.name,
            grossWeight: roundMetal(b.grossWeight || fineIssued),
            netWeight: roundMetal(b.netWeight || fineIssued),
            touchPurity: roundPurity(b.touchPurity || 91.6),
            pieces: Number(b.pieces || 1),
          },
          include: { stages: true, stageChallans: true, stoneDetails: true },
        });

        await syncJobworkLedgerEntries(saved, tx);
        return tx.jobwork.findUnique({
          where: { id: saved.id },
          include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializeJobwork(created));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const b = req.body;

    const existing = await findJobByIdOrNo(tenantId, id);
    if (!existing) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        const saved = await tx.jobwork.update({
          where: { id: existing.id },
          data: {
            status: b.status !== undefined ? String(b.status) : existing.status,
            currentStage: b.currentStage !== undefined ? Number(b.currentStage) : existing.currentStage,
            grossWeight: b.grossWeight !== undefined ? roundMetal(b.grossWeight) : existing.grossWeight,
            lessWeight: b.lessWeight !== undefined ? roundMetal(b.lessWeight) : existing.lessWeight,
            netWeight: b.netWeight !== undefined ? roundMetal(b.netWeight) : existing.netWeight,
            touchPurity: b.touchPurity !== undefined ? roundPurity(b.touchPurity) : existing.touchPurity,
            labourPercentage: b.labourPercentage !== undefined ? roundPurity(b.labourPercentage) : existing.labourPercentage,
            fineGoldReturned: b.fineGoldReturned !== undefined ? roundMetal(b.fineGoldReturned) : existing.fineGoldReturned,
            wastage: b.wastage !== undefined ? roundMetal(b.wastage) : existing.wastage,
            returnDate: b.returnDate !== undefined ? String(b.returnDate) : existing.returnDate,
            stage1MetalAdded: b.stage1MetalAdded !== undefined ? roundMetal(b.stage1MetalAdded) : existing.stage1MetalAdded,
            stage1Touch: b.stage1Touch !== undefined ? roundPurity(b.stage1Touch) : existing.stage1Touch,
            stage2MetalAdded: b.stage2MetalAdded !== undefined ? roundMetal(b.stage2MetalAdded) : existing.stage2MetalAdded,
            stage2Touch: b.stage2Touch !== undefined ? roundPurity(b.stage2Touch) : existing.stage2Touch,
            stage3MetalAdded: b.stage3MetalAdded !== undefined ? roundMetal(b.stage3MetalAdded) : existing.stage3MetalAdded,
            stage3GramsSubtracted:
              b.stage3GramsSubtracted !== undefined ? roundMetal(b.stage3GramsSubtracted) : existing.stage3GramsSubtracted,
            stage3Touch: b.stage3Touch !== undefined ? roundPurity(b.stage3Touch) : existing.stage3Touch,
            returnedScrapWeight:
              b.returnedScrapWeight !== undefined ? roundMetal(b.returnedScrapWeight) : existing.returnedScrapWeight,
            returnedScrapPurity:
              b.returnedScrapPurity !== undefined ? roundPurity(b.returnedScrapPurity) : existing.returnedScrapPurity,
          },
        });

        const pureIssued = toDec(saved.pureGoldIssued).gt(0) ? toDec(saved.pureGoldIssued) : toDec(saved.fineGoldIssued);
        const stg1Net = addDec(pureIssued, saved.stage1MetalAdded);
        const stg2Net = addDec(stg1Net, saved.stage2MetalAdded);
        const stg3Net = subDec(addDec(stg2Net, saved.stage3MetalAdded), saved.stage3GramsSubtracted);
        const calcNet = saved.currentStage >= 3 ? stg3Net : saved.currentStage === 2 ? stg2Net : stg1Net;

        let finalSaved = saved;
        if (calcNet.gt(0)) {
          const activeTouch =
            saved.currentStage >= 3
              ? toDec(saved.stage3Touch).gt(0)
                ? saved.stage3Touch
                : saved.touchPurity
              : saved.currentStage === 2
              ? toDec(saved.stage2Touch).gt(0)
                ? saved.stage2Touch
                : saved.touchPurity
              : toDec(saved.stage1Touch).gt(0)
              ? saved.stage1Touch
              : saved.touchPurity;

          finalSaved = await tx.jobwork.update({
            where: { id: saved.id },
            data: {
              netWeight: roundMetal(calcNet),
              grossWeight: toDec(saved.grossWeight).lt(calcNet) ? roundMetal(calcNet) : saved.grossWeight,
              touchPurity: roundPurity(activeTouch),
              fineGoldReturned: calcFineWeight(calcNet, activeTouch, 0),
            },
          });
        }

        if (finalSaved.status === "Completed & Inwarded" && existing.status !== "Completed & Inwarded") {
          const labourAmt = roundCash(
            b.labourBilling?.labourAmount ?? mulDec(mulDec(finalSaved.grossWeight, 100), finalSaved.labourPercentage)
          );
          if (labourAmt.gt(0)) {
            await tx.karigar.update({
              where: { id: finalSaved.karigarId },
              data: { cashKhataBalance: roundCash(subDec(await tx.karigar.findUnique({ where: { id: finalSaved.karigarId } }).then((k) => k?.cashKhataBalance || 0), labourAmt)) },
            });
            await tx.ledgerEntry.create({
              data: {
                tenantId,
                date: parseSafeDate(finalSaved.returnDate).date,
                voucher: `${finalSaved.jobNo}-LBR`,
                vno: finalSaved.jobNo,
                partyType: "KARIGAR",
                karigarId: finalSaved.karigarId,
                partyId: finalSaved.karigarId,
                party: finalSaved.karigarName,
                account: "KARIGAR LABOUR PAYABLE",
                particulars: `Labour charges credited for Jobwork ${finalSaved.jobNo}`,
                debit: toDec(0),
                credit: labourAmt,
                balance: labourAmt,
                voucherType: "Labour Credit",
                sourceType: "JOBWORK_LABOUR",
                sourceId: finalSaved.id,
              },
            });
          }
        }

        await syncJobworkLedgerEntries(finalSaved, tx);
        return tx.jobwork.findUnique({
          where: { id: finalSaved.id },
          include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json(serializeJobwork(updated));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const job = await findJobByIdOrNo(tenantId, id);

    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    if (job.isCancelled) {
      res.status(400).json({ error: "Jobwork order is already cancelled" });
      return;
    }

    const cancelled = await prisma.$transaction(
      async (tx) => {
        const updated = await tx.jobwork.update({
          where: { id: job.id },
          data: { isCancelled: true, status: "CANCELLED" },
        });

        // Reverse stock movements belonging to this jobwork
        await InventoryService.reverseMovement("JOBWORK", job.jobNo, `Jobwork ${job.jobNo} cancelled`, tx, tenantId);
        if (job.sourceLotId) {
          await InventoryService.reverseMovement("JOBWORK", job.sourceLotId, `Jobwork ${job.jobNo} cancelled`, tx, tenantId);
        }

        await tx.stockMovement.updateMany({
          where: { tenantId, referenceType: "JOBWORK", referenceId: job.jobNo, isCancelled: false },
          data: { isCancelled: true },
        });

        await tx.karigarMetalLedger.updateMany({
          where: { tenantId, OR: [{ jobId: job.id }, { jobNumber: job.jobNo }] },
          data: { isCancelled: true },
        });

        await tx.ledgerEntry.updateMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ voucher: { contains: job.jobNo } }, { vno: job.jobNo }, { sourceId: job.id }],
          },
          data: { isCancelled: true, cancelledAt: new Date(), cancelledReason: `Jobwork ${job.jobNo} cancelled` },
        });

        await tx.universalLedgerEntry.updateMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ referenceId: job.id }, { referenceId: job.jobNo }, { referenceNumber: job.jobNo }],
          },
          data: { isCancelled: true, cancelledAt: new Date(), status: "CANCELLED" },
        });

        // Recalculate affected karigars
        const affected = Array.from(
          new Set([job.karigarId, job.karigar2Id, job.karigar3Id].filter((x) => x && isUuid(x)))
        ) as string[];
        const [remJobs, remVch] = await Promise.all([
          tx.jobwork.findMany({ where: { tenantId, isCancelled: false } }),
          tx.karigarVoucher.findMany({ where: { tenantId, isCancelled: false } }),
        ]);

        for (const kId of affected) {
          const kDoc = await tx.karigar.findUnique({ where: { id: kId } });
          if (!kDoc) continue;
          let gIss = toDec(0);
          let gRet = toDec(0);
          let cnt = 0;

          for (const rj of remJobs) {
            const is1 = rj.karigarId === kId;
            const is2 = rj.karigar2Id === kId;
            const is3 = rj.karigar3Id === kId;
            if (is1 || is2 || is3) cnt += 1;
            if (is1) {
              gIss = addDec(gIss, toDec(rj.fineGoldIssued).gt(0) ? rj.fineGoldIssued : rj.pureGoldIssued);
              if (rj.karigar2Id || rj.status === "Completed & Restocked" || rj.status === "COMPLETED") {
                gRet = addDec(gRet, rj.fineGoldReturned);
              }
            }
            if (is2) {
              gIss = addDec(gIss, rj.fineGoldReturned);
              if (rj.karigar3Id || rj.status === "Completed & Restocked" || rj.status === "COMPLETED") {
                gRet = addDec(gRet, rj.fineGoldReturned);
              }
            }
            if (is3) {
              gIss = addDec(gIss, rj.fineGoldReturned);
              if (rj.status === "Completed & Restocked" || rj.status === "COMPLETED") {
                gRet = addDec(gRet, rj.fineGoldReturned);
              }
            }
          }
          for (const v of remVch) {
            if (v.karigarId === kId) {
              if (v.voucherType === "ISSUE") gIss = addDec(gIss, v.totalFineGold);
              else if (v.voucherType === "RECEIVE") gRet = addDec(gRet, v.totalFineGold);
            }
          }
          const bal = roundMetal(addDec(kDoc.openingFineGold, subDec(gIss, gRet)));
          await tx.karigar.update({
            where: { id: kDoc.id },
            data: {
              goldIssued: roundMetal(gIss),
              goldReturned: roundMetal(gRet),
              fineGoldKhata: bal,
              jobMaterialBalance: maxDec(0, roundMetal(subDec(gIss, gRet))),
              jobCount: cnt,
            },
          });
        }

        return updated;
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({
      message: `Jobwork ${job.jobNo} cancelled and associated inventory/karigar balances reversed cleanly.`,
      purgedJobNo: job.jobNo,
      jobwork: serializeJobwork(cancelled),
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const addStageChallan = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const count = job.stageChallans.length + 1;
      const challanNo = `CHL-${job.jobNo}-${count}`;

      const challan = await tx.jobworkStageChallan.create({
        data: {
          jobworkId: job.id,
          challanNo,
          stageNo: Number(req.body.stageNo || count),
          fromKarigarId: String(req.body.fromKarigarId || job.karigarId),
          fromKarigarName: String(req.body.fromKarigarName || job.karigarName),
          toKarigarId: String(req.body.toKarigarId || ""),
          toKarigarName: String(req.body.toKarigarName || ""),
          stageRole: String(req.body.stageRole || "Casting to Setting"),
          grossWeightSent: roundMetal(req.body.grossWeightSent || 0),
          netWeightSent: roundMetal(req.body.netWeightSent || 0),
          touchPurity: roundPurity(req.body.touchPurity || 91.6),
          fineGoldEquivalent: roundMetal(req.body.fineGoldEquivalent || 0),
          issuedDate: String(req.body.issuedDate || formatIsoDate(new Date())),
          status: "Handed Over",
          remarks: String(req.body.remarks || ""),
        },
      });

      const refreshed = await tx.jobwork.findUnique({
        where: { id: job.id },
        include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
      });
      return { challan, job: refreshed };
    });

    res.json({
      message: "Stage handover challan created successfully",
      challan: result.challan,
      job: serializeJobwork(result.job),
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const settleKarigarLabour = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { karigarId, amount, mode, fineGoldGms, narration } = req.body;

    const karigar = await findKarigarForJob(tenantId, karigarId, undefined);
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const payAmt = roundCash(amount || 0);
    const fineGms = roundMetal(fineGoldGms || 0);

    const updated = await prisma.$transaction(async (tx) => {
      const nextCash = payAmt.gt(0) ? roundCash(addDec(karigar.cashKhataBalance, payAmt)) : karigar.cashKhataBalance;
      const nextGold = fineGms.gt(0) ? roundMetal(subDec(karigar.fineGoldKhata, fineGms)) : karigar.fineGoldKhata;

      const savedK = await tx.karigar.update({
        where: { id: karigar.id },
        data: { cashKhataBalance: nextCash, fineGoldKhata: nextGold },
      });

      const vNo = await SequenceService.nextVoucherNumber(tenantId, "SETTLE", tx);
      await tx.ledgerEntry.create({
        data: {
          tenantId,
          date: new Date(),
          voucher: vNo,
          vno: `LAB-${karigar.code}`,
          partyType: "KARIGAR",
          karigarId: karigar.id,
          partyId: karigar.id,
          party: karigar.name,
          account: mode === "FINE_GOLD" ? "FINE GOLD LABOUR SETTLEMENT" : "CASH LABOUR SETTLEMENT",
          particulars: narration || `Labour settled via ${mode} (${payAmt.gt(0) ? "₹" + decNum(payAmt) : decNum(fineGms) + "g Fine"})`,
          debit: payAmt,
          credit: toDec(0),
          balance: nextCash,
          voucherType: "Labour Settlement",
          sourceType: "LABOUR_SETTLEMENT",
          sourceId: karigar.id,
          createdBy: req.user?.name || "System Admin",
        },
      });

      return savedK;
    });

    res.json({ message: "Karigar labour settled successfully", karigar: serializeKarigar(updated) });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const issueMetalFromInventory = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { lotId, karigarId, karigarName, weightIssued, piecesIssued, itemName, targetPurity, expectedDate, remarks } =
      req.body;

    if (!lotId || !karigarId || !weightIssued) {
      res.status(400).json({ error: "lotId, karigarId, and weightIssued are required" });
      return;
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const lot = isUuid(lotId)
          ? await tx.inventoryLot.findFirst({ where: { id: lotId, tenantId } })
          : await tx.inventoryLot.findFirst({
              where: { tenantId, OR: [{ lot: lotId }, { sku: lotId }, { barcode: lotId }] },
            });
        if (!lot) throw new Error("Inventory Lot not found");

        const wtToDeduct = roundMetal(weightIssued);
        let pcsToDeduct = Number(piecesIssued) || 0;
        const currentNet = toDec(lot.currentNetWeight).gt(0) ? toDec(lot.currentNetWeight) : toDec(lot.weight);
        if (wtToDeduct.gt(currentNet) && currentNet.gt(0)) {
          throw new Error(`Insufficient stock in lot ${lot.lot}. Available: ${decNum(currentNet)}g, Requested: ${decNum(wtToDeduct)}g`);
        }
        if (wtToDeduct.lt(currentNet) && pcsToDeduct >= (lot.pieces || 1)) {
          pcsToDeduct = 0;
        }

        await InventoryService.recordMovement(
          {
            tenantId,
            productId: lot.id,
            movementType: "KARIGAR_ISSUE",
            referenceType: "JOBWORK",
            referenceId: lot.lot,
            quantity: pcsToDeduct,
            grossWeight: decNum(wtToDeduct),
            netWeight: decNum(wtToDeduct),
            rate: decNum(lot.ratePerGram),
            totalValue: decNum(roundCash(mulDec(lot.ratePerGram, wtToDeduct))),
            locationId: lot.locationId || "MAIN_VAULT",
            locationName: lot.warehouse || "Main HQ Vault",
            remarks: remarks || `Pure metal issued to Karigar ${karigarName || ""} (${decNum(wtToDeduct)}g)`,
            allowNegativeStock: true,
          },
          tx
        );

        let tunch = toDec(lot.tunch);
        if (tunch.lte(0)) {
          tunch = targetPurity
            ? toDec(parsePurityValue(targetPurity, itemName || lot.itemName))
            : lot.stamp || lot.purity
            ? toDec(parsePurityValue(lot.stamp || lot.purity, lot.itemName))
            : toDec((lot.itemName || "").toLowerCase().includes("fine") ? 99.5 : 91.6);
        }
        const fineIssued = calcFineWeight(wtToDeduct, tunch, 0);

        const karigar = await findKarigarForJob(tenantId, karigarId, karigarName, tx);
        if (!karigar) throw new Error("Karigar profile not found");

        const nextKhata = roundMetal(addDec(karigar.fineGoldKhata, fineIssued));
        await tx.karigar.update({
          where: { id: karigar.id },
          data: {
            goldIssued: roundMetal(addDec(karigar.goldIssued, fineIssued)),
            fineGoldKhata: nextKhata,
            jobCount: karigar.jobCount + 1,
          },
        });

        const vNo = await SequenceService.nextVoucherNumber(tenantId, "JOB-ISS", tx);
        await tx.ledgerEntry.create({
          data: {
            tenantId,
            date: new Date(),
            voucher: vNo,
            vno: lot.lot,
            partyType: "KARIGAR",
            karigarId: karigar.id,
            partyId: karigar.id,
            party: karigar.name,
            account: "FINE GOLD ISSUE A/C",
            particulars: `Pure Metal ${decNum(wtToDeduct)}g (${decNum(tunch)}%) issued from Inventory Lot #${lot.lot} for ${itemName || "Jobwork"}`,
            debit: toDec(0),
            goldDebit: fineIssued,
            credit: toDec(0),
            balance: nextKhata,
            voucherType: "Fine Gold Issue",
            sourceType: "KARIGAR_ISSUE",
            sourceId: lot.id,
          },
        });

        const jobNo = await SequenceService.nextDocumentCode(tenantId, "JOB", 3, "-", tx);
        const createdJob = await tx.jobwork.create({
          data: {
            tenantId,
            jobNo,
            karigarId: karigar.id,
            karigarName: karigar.name,
            karigar1Role: "Casting & Moulding",
            targetPurity: String(targetPurity || `${decNum(tunch)}%`),
            itemName: String(itemName || lot.itemName || "Custom Gold Ornament"),
            fineGoldIssued: fineIssued,
            pureGoldIssued: wtToDeduct,
            issueDate: new Date(),
            expectedDate: String(expectedDate || ""),
            status: "Issued / In Production",
            currentStage: 1,
            sourceLotId: lot.id,
            currentKarigarId: karigar.id,
            currentKarigarName: karigar.name,
            currentJobMaterialGross: wtToDeduct,
            currentJobMaterialFine: fineIssued,
            grossWeight: wtToDeduct,
            netWeight: wtToDeduct,
            touchPurity: tunch,
            pieces: pcsToDeduct || 1,
          },
          include: { stages: true, stageChallans: true, stoneDetails: true },
        });

        await syncJobworkLedgerEntries(createdJob, tx);
        return tx.jobwork.findUnique({
          where: { id: createdJob.id },
          include: { stages: true, stageChallans: true, stoneDetails: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializeJobwork(result));
  } catch (error) {
    const msg = (error as Error).message;
    res.status(msg.includes("not found") ? 404 : 400).json({ error: msg });
  }
};

export const advanceJobworkStage = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const { stageNo, returnedWeight, touchPurity, nextKarigarId, nextKarigarName, nextStageRole, remarks } = req.body;
    const targetStage = Number(stageNo) || (job.currentStage || 1) + 1;
    if (targetStage > 3) {
      res.status(400).json({ error: "Maximum stage is 3. Use complete-and-restock for completion." });
      return;
    }

    const retWt = roundMetal(returnedWeight || 0);
    const tch = roundPurity(touchPurity || 99.5);
    const fineRet = calcFineWeight(retWt, tch, 0);
    const todayStr = formatIsoDate(new Date());

    const updated = await prisma.$transaction(
      async (tx) => {
        if (targetStage === 2) {
          if (job.karigarId && fineRet.gt(0)) {
            const k1 = await tx.karigar.findUnique({ where: { id: job.karigarId } });
            if (k1) {
              await tx.karigar.update({
                where: { id: k1.id },
                data: {
                  goldReturned: roundMetal(addDec(k1.goldReturned, fineRet)),
                  fineGoldKhata: roundMetal(subDec(k1.fineGoldKhata, fineRet)),
                },
              });
            }
          }

          let k2Id = job.karigar2Id;
          let k2Name = String(nextKarigarName || job.karigar2Name || "Karigar 2");
          if (nextKarigarId || nextKarigarName) {
            const k2 = await findKarigarForJob(tenantId, nextKarigarId, nextKarigarName, tx);
            if (k2) {
              k2Id = k2.id;
              k2Name = k2.name;
              await tx.karigar.update({
                where: { id: k2.id },
                data: {
                  goldIssued: roundMetal(addDec(k2.goldIssued, fineRet)),
                  fineGoldKhata: roundMetal(addDec(k2.fineGoldKhata, fineRet)),
                  jobCount: k2.jobCount + 1,
                },
              });
            }
          }

          const initIssued = toDec(job.pureGoldIssued).gt(0) ? toDec(job.pureGoldIssued) : toDec(job.fineGoldIssued);
          await tx.jobworkStageChallan.create({
            data: {
              jobworkId: job.id,
              challanNo: `CHL-${job.jobNo}-STG2`,
              stageNo: 2,
              fromKarigarId: job.karigarId,
              fromKarigarName: job.karigarName,
              toKarigarId: k2Id,
              toKarigarName: k2Name,
              stageRole: String(nextStageRole || "Setting"),
              grossWeightSent: retWt,
              netWeightSent: retWt,
              touchPurity: tch,
              fineGoldEquivalent: fineRet,
              issuedDate: todayStr,
              status: "Handed Over",
              remarks: String(remarks || "Stage 1 handover to Stage 2"),
            },
          });

          const saved = await tx.jobwork.update({
            where: { id: job.id },
            data: {
              currentStage: 2,
              karigar2Id: k2Id,
              karigar2Name: k2Name,
              karigar2Role: nextStageRole ? String(nextStageRole) : job.karigar2Role,
              currentKarigarId: isUuid(k2Id) ? k2Id : job.currentKarigarId,
              currentKarigarName: k2Name,
              stage1MetalAdded: roundMetal(subDec(retWt, initIssued)),
              stage1Touch: tch,
              touchPurity: tch,
              grossWeight: retWt,
              netWeight: retWt,
              fineGoldReturned: fineRet,
            },
          });
          await syncJobworkLedgerEntries(saved, tx);
        } else if (targetStage === 3) {
          const senderKId = isUuid(job.karigar2Id) ? job.karigar2Id : job.karigarId;
          const senderKName = job.karigar2Name || job.karigarName;

          if (senderKId && fineRet.gt(0)) {
            const k2 = await tx.karigar.findUnique({ where: { id: senderKId } });
            if (k2) {
              await tx.karigar.update({
                where: { id: k2.id },
                data: {
                  goldReturned: roundMetal(addDec(k2.goldReturned, fineRet)),
                  fineGoldKhata: roundMetal(subDec(k2.fineGoldKhata, fineRet)),
                },
              });
            }
          }

          let k3Id = job.karigar3Id;
          let k3Name = String(nextKarigarName || job.karigar3Name || "Karigar 3");
          if (nextKarigarId || nextKarigarName) {
            const k3 = await findKarigarForJob(tenantId, nextKarigarId, nextKarigarName, tx);
            if (k3) {
              k3Id = k3.id;
              k3Name = k3.name;
              await tx.karigar.update({
                where: { id: k3.id },
                data: {
                  goldIssued: roundMetal(addDec(k3.goldIssued, fineRet)),
                  fineGoldKhata: roundMetal(addDec(k3.fineGoldKhata, fineRet)),
                  jobCount: k3.jobCount + 1,
                },
              });
            }
          }

          const initIssued = toDec(job.pureGoldIssued).gt(0) ? toDec(job.pureGoldIssued) : toDec(job.fineGoldIssued);
          const stg1Net = addDec(initIssued, job.stage1MetalAdded);
          await tx.jobworkStageChallan.create({
            data: {
              jobworkId: job.id,
              challanNo: `CHL-${job.jobNo}-STG3`,
              stageNo: 3,
              fromKarigarId: senderKId,
              fromKarigarName: senderKName,
              toKarigarId: k3Id,
              toKarigarName: k3Name,
              stageRole: String(nextStageRole || "Polishing"),
              grossWeightSent: retWt,
              netWeightSent: retWt,
              touchPurity: tch,
              fineGoldEquivalent: fineRet,
              issuedDate: todayStr,
              status: "Handed Over",
              remarks: String(remarks || "Stage 2 handover to Stage 3"),
            },
          });

          const saved = await tx.jobwork.update({
            where: { id: job.id },
            data: {
              currentStage: 3,
              karigar3Id: k3Id,
              karigar3Name: k3Name,
              karigar3Role: nextStageRole ? String(nextStageRole) : job.karigar3Role,
              currentKarigarId: isUuid(k3Id) ? k3Id : job.currentKarigarId,
              currentKarigarName: k3Name,
              stage2MetalAdded: roundMetal(subDec(retWt, stg1Net)),
              stage2Touch: tch,
              touchPurity: tch,
              grossWeight: retWt,
              netWeight: retWt,
              fineGoldReturned: fineRet,
            },
          });
          await syncJobworkLedgerEntries(saved, tx);
        }

        return tx.jobwork.findUnique({
          where: { id: job.id },
          include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({ message: `Jobwork stage updated to Step ${targetStage}`, job: serializeJobwork(updated) });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const completeAndRestockJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const {
      tagNo, itemName, category, grossWeight, lessWeight, netWeight,
      touchPurity, wastageGms, labourRate, labourOn, ratePerGram,
      scrapWeight, scrapPurity, warehouse, locationId, remark,
    } = req.body;

    const gr = roundMetal(grossWeight || 0);
    const less = roundMetal(lessWeight || 0);
    const net = toDec(netWeight).gt(0) ? roundMetal(netWeight) : maxDec(0, subDec(gr, less));
    const tunch =
      touchPurity !== undefined && Number(touchPurity) > 0
        ? roundPurity(touchPurity)
        : toDec(job.touchPurity).gt(0)
        ? toDec(job.touchPurity)
        : toDec(parsePurityValue(job.targetPurity, job.itemName));
    const wstg = roundPurity(wastageGms || 0);
    const lbrRate = roundCash(labourRate || 0);
    const goldRate = Number(ratePerGram) > 0 ? roundCash(ratePerGram) : toDec(0);

    const fineReturned = calcFineWeight(net, tunch, wstg);
    const scrpWt = roundMetal(scrapWeight || 0);
    const scrpTunch = scrapPurity !== undefined && Number(scrapPurity) > 0 ? roundPurity(scrapPurity) : tunch;
    const fineScrapReturned = calcFineWeight(scrpWt, scrpTunch, 0);
    const totalFineCredited = addDec(fineReturned, fineScrapReturned);

    const result = await prisma.$transaction(
      async (tx) => {
        const seq = await SequenceService.nextSequence(tenantId, "TAG", "", tx);
        const lotCode = String(tagNo || `TAG-${job.jobNo}-${seq}`);
        const lineLabour = (labourOn || "Wt") === "Pc" ? lbrRate : roundCash(mulDec(net, lbrRate));
        const totalItemValue = roundCash(addDec(mulDec(net, goldRate), lineLabour));

        const activeKarigarName = job.karigar3Name || job.karigar2Name || job.karigarName;
        const locCode = String(locationId || (warehouse ? String(warehouse).toUpperCase().replace(/\s+/g, "_") : "MAIN_VAULT"));

        const newLot = await tx.inventoryLot.create({
          data: {
            tenantId,
            lot: lotCode,
            sku: lotCode,
            barcode: lotCode,
            itemName: String(itemName || job.itemName),
            category: String(category || "Gold Jewellery"),
            metal: "Gold",
            purity: `${decNum(tunch)}%`,
            stamp: `${decNum(tunch)}%`,
            tunch,
            wstg,
            grossWeight: gr,
            weight: net,
            lessWeight: less,
            goldFineWeight: fineReturned,
            ratePerGram: goldRate,
            labourRate: lbrRate,
            labourOn: String(labourOn || "Wt"),
            pieces: 0,
            openingQuantity: 1,
            openingGrossWeight: gr,
            openingNetWeight: net,
            currentGrossWeight: toDec(0),
            currentNetWeight: toDec(0),
            currentStockValue: toDec(0),
            openingValue: totalItemValue,
            status: "In Vault",
            warehouse: String(warehouse || "HQ Vault"),
            locationId: locCode,
            remark: String(remark || `Finished Item Restocked from Karigar ${activeKarigarName} (Job #${job.jobNo})`),
          },
        });

        await InventoryService.recordMovement(
          {
            tenantId,
            productId: newLot.id,
            movementType: "KARIGAR_RESTOCK",
            referenceType: "JOBWORK",
            referenceId: job.jobNo,
            quantity: 1,
            grossWeight: decNum(gr),
            netWeight: decNum(net),
            tunch: decNum(tunch),
            goldFineWeight: decNum(fineReturned),
            rate: decNum(goldRate),
            totalValue: decNum(totalItemValue),
            locationId: locCode,
            locationName: String(warehouse || "HQ Vault"),
            remarks: `Restocked finished item Tag #${lotCode} from Karigar ${activeKarigarName}`,
          },
          tx
        );

        const updatedJob = await tx.jobwork.update({
          where: { id: job.id },
          data: {
            status: "Completed & Restocked",
            currentStage: 4,
            pieces: 1,
            grossWeight: gr,
            lessWeight: less,
            netWeight: net,
            touchPurity: tunch,
            fineGoldReturned: fineReturned,
            wastage: wstg,
            returnedScrapWeight: scrpWt,
            returnedScrapPurity: scrpTunch,
            returnDate: formatIsoDate(new Date()),
            savedLotId: newLot.id,
            originalGoldLeftWithKarigar: maxDec(
              0,
              subDec(toDec(job.pureGoldIssued).gt(0) ? job.pureGoldIssued : job.fineGoldIssued, totalFineCredited)
            ),
          },
        });

        await syncJobworkLedgerEntries(updatedJob, tx);

        const refreshedJob = await tx.jobwork.findUnique({
          where: { id: updatedJob.id },
          include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
        });
        const refreshedLot = await tx.inventoryLot.findUnique({ where: { id: newLot.id } });
        return { job: refreshedJob, lot: refreshedLot, lotCode };
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({
      message: `Jobwork ${job.jobNo} completed successfully! Item restocked to inventory vault under Tag #${result.lotCode}`,
      jobwork: serializeJobwork(result.job),
      newInventoryLot: serializeInventoryLot(result.lot),
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const issueJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      sourceLotId,
      karigarId,
      karigarName,
      itemName,
      targetPurity = "24K (99.5%)",
      pureGoldIssued,
      expectedDate = "",
      remarks = "",
    } = req.body;

    if ((!karigarId && !karigarName) || !pureGoldIssued || Number(pureGoldIssued) <= 0) {
      res.status(400).json({ error: "karigarId and valid pureGoldIssued (grams) are required" });
      return;
    }

    const issuedWt = roundMetal(pureGoldIssued);

    const createdJob = await prisma.$transaction(
      async (tx) => {
        const karigar = await findKarigarForJob(tenantId, karigarId, karigarName, tx);
        if (!karigar) throw new Error("Karigar profile not found");

        let lot = null;
        if (sourceLotId) {
          lot = isUuid(sourceLotId)
            ? await tx.inventoryLot.findFirst({ where: { id: sourceLotId, tenantId } })
            : await tx.inventoryLot.findFirst({
                where: { tenantId, OR: [{ lot: sourceLotId }, { sku: sourceLotId }, { barcode: sourceLotId }] },
              });
          if (lot) {
            await InventoryService.recordMovement(
              {
                tenantId,
                productId: lot.id,
                movementType: "KARIGAR_ISSUE",
                referenceType: "JOBWORK",
                referenceId: lot.lot,
                quantity: 0,
                grossWeight: decNum(issuedWt),
                netWeight: decNum(issuedWt),
                rate: decNum(lot.ratePerGram),
                totalValue: decNum(roundCash(mulDec(lot.ratePerGram, issuedWt))),
                locationId: lot.locationId || "MAIN_VAULT",
                locationName: lot.warehouse || "HQ Vault",
                remarks: `Pure gold issued to Karigar ${karigar.name} (${decNum(issuedWt)}g)`,
                allowNegativeStock: true,
              },
              tx
            );
          }
        }

        const jobNo = await SequenceService.nextDocumentCode(tenantId, "JOB", 3, "-", tx);
        const newJob = await tx.jobwork.create({
          data: {
            tenantId,
            jobNo,
            karigarId: karigar.id,
            karigarName: karigar.name,
            karigar1Role: "Casting & Moulding",
            itemName: String(itemName || "Custom Gold Ornament"),
            targetPurity: String(targetPurity),
            fineGoldIssued: issuedWt,
            pureGoldIssued: issuedWt,
            issueDate: new Date(),
            expectedDate: String(expectedDate),
            status: "Issued / In Production",
            currentStage: 1,
            sourceLotId: lot ? lot.id : null,
            currentKarigarId: karigar.id,
            currentKarigarName: karigar.name,
            currentJobMaterialGross: issuedWt,
            currentJobMaterialFine: issuedWt,
            grossWeight: issuedWt,
            netWeight: issuedWt,
            touchPurity: toDec(99.5),
            reconciliation: {
              issuedFine: decNum(issuedWt),
              netAddedFine: 0,
              netSubtractedFine: 0,
              expectedFinalFine: decNum(issuedWt),
              actualFinalFine: 0,
              varianceFine: 0,
              reconciled: false,
            },
            stages: {
              create: [
                {
                  stageNo: 1,
                  stageName: "Casting & Moulding",
                  karigarId: karigar.id,
                  karigarName: karigar.name,
                  receivedWeight: issuedWt,
                  tunch: toDec(99.5),
                  receivedAt: new Date().toISOString(),
                  status: "ACTIVE",
                  remarks: remarks || "Job initialized at Stage 1",
                },
              ],
            },
          },
          include: { stages: true, stageChallans: true, stoneDetails: true },
        });

        await recordKarigarLedgerEntry(
          {
            tenantId,
            karigarId: karigar.id,
            karigarName: karigar.name,
            jobId: newJob.id,
            jobNumber: jobNo,
            voucherNo: `VCH-ISS-${jobNo}`,
            transactionType: "ISSUE_TO_KARIGAR",
            direction: "DEBIT",
            grossWeight: decNum(issuedWt),
            fineWeight: decNum(issuedWt),
            tunch: 99.5,
            quantity: decNum(issuedWt),
            khataDelta: decNum(issuedWt),
            jobMaterialDelta: decNum(issuedWt),
            description: `Issued ${decNum(issuedWt)}g Pure Gold for Job #${jobNo}`,
            createdBy: req.user?.name || "System Admin",
          },
          tx
        );

        await tx.karigar.update({
          where: { id: karigar.id },
          data: { jobCount: karigar.jobCount + 1 },
        });

        return tx.jobwork.findUnique({
          where: { id: newJob.id },
          include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializeJobwork(createdJob));
  } catch (error) {
    const msg = (error as Error).message;
    res.status(msg.includes("not found") ? 404 : 400).json({ error: msg });
  }
};

export const addMetalToJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { stageNo = 1, weight, tunch = 99.5, metalType = "Gold", remarks = "" } = req.body;
    const addedWt = roundMetal(weight);
    if (addedWt.lte(0)) {
      res.status(400).json({ error: "Valid positive weight is required" });
      return;
    }

    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const stage =
        job.stages.find((s) => s.stageNo === Number(stageNo) && s.status === "ACTIVE") ||
        job.stages[job.stages.length - 1];
      if (!stage) throw new Error("No active stage found for this job");

      await tx.jobworkStage.update({
        where: { id: stage.id },
        data: { addedWeight: roundMetal(addDec(stage.addedWeight, addedWt)) },
      });

      const updatedJob = await tx.jobwork.update({
        where: { id: job.id },
        data: { currentJobMaterialGross: roundMetal(addDec(job.currentJobMaterialGross, addedWt)) },
      });

      const addedFine = calcFineWeight(addedWt, tunch, 0);
      await recordKarigarLedgerEntry(
        {
          tenantId,
          karigarId: stage.karigarId || job.karigarId,
          karigarName: stage.karigarName || job.karigarName,
          jobId: job.id,
          jobNumber: job.jobNo,
          voucherNo: `VCH-ADD-${job.jobNo}-STG${stageNo}`,
          transactionType: "METAL_ADDED",
          direction: "CREDIT",
          metalType,
          grossWeight: decNum(addedWt),
          fineWeight: decNum(addedFine),
          tunch: Number(tunch),
          quantity: decNum(addedWt),
          khataDelta: -decNum(addedFine),
          jobMaterialDelta: decNum(addedWt),
          description: `Added ${decNum(addedWt)}g metal in Job ${job.jobNo} Stage ${stageNo} (${remarks || "Alloy/Metal Add"})`,
        },
        tx
      );

      return tx.jobwork.findUnique({
        where: { id: updatedJob.id },
        include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
      });
    });

    res.json({ message: `Added ${decNum(addedWt)}g metal to Stage ${stageNo}`, jobwork: serializeJobwork(updated) });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const subtractMetalFromJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { stageNo = 1, weight, tunch = 99.5, metalType = "Gold", remarks = "" } = req.body;
    const subWt = roundMetal(weight);
    if (subWt.lte(0)) {
      res.status(400).json({ error: "Valid positive weight is required" });
      return;
    }

    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const stage =
        job.stages.find((s) => s.stageNo === Number(stageNo) && s.status === "ACTIVE") ||
        job.stages[job.stages.length - 1];
      if (!stage) throw new Error("No active stage found for this job");

      await tx.jobworkStage.update({
        where: { id: stage.id },
        data: { subtractedWeight: roundMetal(addDec(stage.subtractedWeight, subWt)) },
      });

      const updatedJob = await tx.jobwork.update({
        where: { id: job.id },
        data: { currentJobMaterialGross: maxDec(0, roundMetal(subDec(job.currentJobMaterialGross, subWt))) },
      });

      const subFine = calcFineWeight(subWt, tunch, 0);
      await recordKarigarLedgerEntry(
        {
          tenantId,
          karigarId: stage.karigarId || job.karigarId,
          karigarName: stage.karigarName || job.karigarName,
          jobId: job.id,
          jobNumber: job.jobNo,
          voucherNo: `VCH-SUB-${job.jobNo}-STG${stageNo}`,
          transactionType: "METAL_SUBTRACTED",
          direction: "DEBIT",
          metalType,
          grossWeight: decNum(subWt),
          fineWeight: decNum(subFine),
          tunch: Number(tunch),
          quantity: decNum(subWt),
          khataDelta: decNum(subFine),
          jobMaterialDelta: -decNum(subWt),
          description: `Subtracted ${decNum(subWt)}g metal/loss in Job ${job.jobNo} Stage ${stageNo} (${remarks || "Filing/Loss/Deduction"})`,
        },
        tx
      );

      return tx.jobwork.findUnique({
        where: { id: updatedJob.id },
        include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
      });
    });

    res.json({ message: `Subtracted ${decNum(subWt)}g metal from Stage ${stageNo}`, jobwork: serializeJobwork(updated) });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const handoverJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      currentStageNo = 1,
      forwardedWeight,
      nextKarigarId,
      nextKarigarName,
      nextStageRole = "Setting & Stone Work",
      remarks = "",
    } = req.body;

    const fwdWt = roundMetal(forwardedWeight);
    if (fwdWt.lte(0) || (!nextKarigarId && !nextKarigarName)) {
      res.status(400).json({ error: "forwardedWeight and nextKarigarId/nextKarigarName are required" });
      return;
    }

    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const userTunch = req.body.tunch ?? req.body.touchPurity;
        let resolvedTunch = toDec(userTunch);
        if (resolvedTunch.lte(0)) {
          resolvedTunch = toDec(job.touchPurity).gt(0)
            ? toDec(job.touchPurity)
            : toDec(parsePurityValue(job.targetPurity, job.itemName));
        }

        let stages = [...job.stages];
        if (stages.length === 0) {
          const initIssued = toDec(job.pureGoldIssued).gt(0)
            ? toDec(job.pureGoldIssued)
            : toDec(job.fineGoldIssued).gt(0)
            ? toDec(job.fineGoldIssued)
            : toDec(job.grossWeight);
          const createdStg = await tx.jobworkStage.create({
            data: {
              jobworkId: job.id,
              stageNo: job.currentStage || 1,
              stageName: job.karigar1Role || "Casting & Moulding",
              karigarId: job.currentKarigarId || job.karigarId,
              karigarName: job.currentKarigarName || job.karigarName || "Karigar 1",
              receivedWeight: initIssued,
              tunch: resolvedTunch,
              receivedAt: new Date().toISOString(),
              status: "ACTIVE",
            },
          });
          stages.push(createdStg);
        }

        const currentStageObj =
          stages.find((s) => s.stageNo === Number(currentStageNo) && s.status === "ACTIVE") ||
          stages[stages.length - 1];
        if (!currentStageObj) throw new Error("Active stage not found for handover");

        const receiverKarigar = await findKarigarForJob(tenantId, nextKarigarId, nextKarigarName, tx);
        if (!receiverKarigar) throw new Error("Receiver Karigar profile not found");

        const recWt = toDec(currentStageObj.receivedWeight);
        const khataImpact = roundMetal(subDec(fwdWt, recWt));
        const fineFwd = calcFineWeight(fwdWt, resolvedTunch, 0);

        await tx.jobworkStage.update({
          where: { id: currentStageObj.id },
          data: {
            forwardedWeight: fwdWt,
            tunch: resolvedTunch,
            fineGoldForwarded: fineFwd,
            khataImpact,
            forwardedAt: new Date().toISOString(),
            status: "COMPLETED",
          },
        });

        await recordKarigarLedgerEntry(
          {
            tenantId,
            karigarId: currentStageObj.karigarId,
            karigarName: currentStageObj.karigarName,
            jobId: job.id,
            jobNumber: job.jobNo,
            voucherNo: `VCH-HND-OUT-${job.jobNo}-STG${currentStageNo}`,
            transactionType: "HANDOVER_FROM_KARIGAR",
            direction: "CREDIT",
            grossWeight: decNum(fwdWt),
            fineWeight: decNum(fineFwd),
            tunch: decNum(resolvedTunch),
            quantity: decNum(fwdWt),
            khataDelta: -decNum(fineFwd),
            jobMaterialDelta: -decNum(recWt),
            description: `Handed over Job ${job.jobNo} Stage ${currentStageNo} (${decNum(fwdWt)}g @ ${decNum(resolvedTunch)}% = ${decNum(fineFwd)}g fine) to ${receiverKarigar.name}`,
          },
          tx
        );

        await recordKarigarLedgerEntry(
          {
            tenantId,
            karigarId: receiverKarigar.id,
            karigarName: receiverKarigar.name,
            jobId: job.id,
            jobNumber: job.jobNo,
            voucherNo: `VCH-HND-IN-${job.jobNo}-STG${Number(currentStageNo) + 1}`,
            transactionType: "HANDOVER_TO_KARIGAR",
            direction: "DEBIT",
            grossWeight: decNum(fwdWt),
            fineWeight: decNum(fineFwd),
            tunch: decNum(resolvedTunch),
            quantity: decNum(fwdWt),
            khataDelta: decNum(fineFwd),
            jobMaterialDelta: decNum(fwdWt),
            description: `Received Job ${job.jobNo} Stage ${Number(currentStageNo) + 1} (${decNum(fwdWt)}g @ ${decNum(resolvedTunch)}% = ${decNum(fineFwd)}g fine) from ${currentStageObj.karigarName}`,
          },
          tx
        );

        const nextStageNo = Number(currentStageNo) + 1;
        await tx.jobworkStage.create({
          data: {
            jobworkId: job.id,
            stageNo: nextStageNo,
            stageName: String(nextStageRole),
            karigarId: receiverKarigar.id,
            karigarName: receiverKarigar.name,
            receivedWeight: fwdWt,
            tunch: resolvedTunch,
            receivedAt: new Date().toISOString(),
            status: "ACTIVE",
            remarks: remarks || `Handed over from ${currentStageObj.karigarName}`,
          },
        });

        await tx.jobworkStageChallan.create({
          data: {
            jobworkId: job.id,
            challanNo: `CHL-${job.jobNo}-STG${nextStageNo}`,
            stageNo: Number(currentStageNo),
            fromKarigarId: currentStageObj.karigarId,
            fromKarigarName: currentStageObj.karigarName,
            toKarigarId: receiverKarigar.id,
            toKarigarName: receiverKarigar.name,
            stageRole: String(nextStageRole),
            grossWeightSent: fwdWt,
            netWeightSent: fwdWt,
            touchPurity: resolvedTunch,
            fineGoldEquivalent: fineFwd,
            issuedDate: formatIsoDate(new Date()),
            status: "Handed Over",
            remarks: remarks || "Inter-Karigar stage handover",
          },
        });

        const patch: Prisma.JobworkUpdateInput = {
          currentStage: nextStageNo,
          currentKarigar: { connect: { id: receiverKarigar.id } },
          currentKarigarName: receiverKarigar.name,
          currentJobMaterialGross: fwdWt,
          touchPurity: resolvedTunch,
          netWeight: fwdWt,
          fineGoldReturned: fineFwd,
        };
        if (nextStageNo === 2) {
          patch.karigar2Id = receiverKarigar.id;
          patch.karigar2Name = receiverKarigar.name;
          patch.karigar2Role = String(nextStageRole);
          patch.stage1MetalAdded = khataImpact;
          patch.stage1Touch = resolvedTunch;
        } else if (nextStageNo === 3) {
          patch.karigar3Id = receiverKarigar.id;
          patch.karigar3Name = receiverKarigar.name;
          patch.karigar3Role = String(nextStageRole);
          patch.stage2MetalAdded = khataImpact;
          patch.stage2Touch = resolvedTunch;
        }

        const updatedJob = await tx.jobwork.update({ where: { id: job.id }, data: patch });
        await syncJobworkLedgerEntries(updatedJob, tx);

        const refreshed = await tx.jobwork.findUnique({
          where: { id: job.id },
          include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
        });
        return { job: refreshed, receiverName: receiverKarigar.name, nextStageNo };
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({
      message: `Job ${job.jobNo} handed over to ${result.receiverName} (Stage ${result.nextStageNo})`,
      jobwork: serializeJobwork(result.job),
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const receiveJobworkToVault = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      finalWeight,
      tagNo,
      itemName,
      category = "Gold Jewellery",
      warehouse = "HQ Vault",
      locationId = "MAIN_VAULT",
      remarks = "",
    } = req.body;

    const fWt = roundMetal(finalWeight);
    if (fWt.lte(0)) {
      res.status(400).json({ error: "Valid finalWeight is required" });
      return;
    }

    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const userTunch = req.body.tunch ?? req.body.touchPurity;
        let resolvedTunch = toDec(userTunch);
        if (resolvedTunch.lte(0)) {
          resolvedTunch = toDec(job.touchPurity).gt(0)
            ? toDec(job.touchPurity)
            : toDec(parsePurityValue(job.targetPurity, job.itemName));
        }

        let stages = [...job.stages];
        if (stages.length === 0) {
          const initIssued = toDec(job.pureGoldIssued).gt(0)
            ? toDec(job.pureGoldIssued)
            : toDec(job.fineGoldIssued).gt(0)
            ? toDec(job.fineGoldIssued)
            : toDec(job.grossWeight);
          const createdStg = await tx.jobworkStage.create({
            data: {
              jobworkId: job.id,
              stageNo: job.currentStage || 1,
              stageName: job.karigar1Role || "Polishing & Hallmarking",
              karigarId: job.currentKarigarId || job.karigarId,
              karigarName: job.currentKarigarName || job.karigarName || "Karigar",
              receivedWeight: initIssued,
              tunch: resolvedTunch,
              receivedAt: new Date().toISOString(),
              status: "ACTIVE",
            },
          });
          stages.push(createdStg);
        }

        const currentStageObj = stages.find((s) => s.status === "ACTIVE") || stages[stages.length - 1];
        if (!currentStageObj) throw new Error("No active stage found for vault receipt");

        const recWt = toDec(currentStageObj.receivedWeight);
        const khataImpact = roundMetal(subDec(fWt, recWt));
        const fineVaultFwd = calcFineWeight(fWt, resolvedTunch, 0);

        await tx.jobworkStage.update({
          where: { id: currentStageObj.id },
          data: {
            forwardedWeight: fWt,
            tunch: resolvedTunch,
            fineGoldForwarded: fineVaultFwd,
            khataImpact,
            forwardedAt: new Date().toISOString(),
            status: "COMPLETED",
          },
        });

        await recordKarigarLedgerEntry(
          {
            tenantId,
            karigarId: currentStageObj.karigarId,
            karigarName: currentStageObj.karigarName,
            jobId: job.id,
            jobNumber: job.jobNo,
            voucherNo: `VCH-VLT-${job.jobNo}`,
            transactionType: "VAULT_RECEIPT",
            direction: "CREDIT",
            grossWeight: decNum(fWt),
            fineWeight: decNum(fineVaultFwd),
            tunch: decNum(resolvedTunch),
            quantity: decNum(fWt),
            khataDelta: -decNum(fineVaultFwd),
            jobMaterialDelta: -decNum(recWt),
            description: `Job ${job.jobNo} finished & received into Vault (${decNum(fWt)}g @ ${decNum(resolvedTunch)}% = ${decNum(fineVaultFwd)}g fine).`,
          },
          tx
        );

        const seq = await SequenceService.nextSequence(tenantId, "TAG", "", tx);
        const lotCode = String(tagNo || `TAG-${job.jobNo}-${seq}`);
        const goldRate = Number(req.body.ratePerGram) > 0 ? roundCash(req.body.ratePerGram) : toDec(0);
        const totalItemValue = roundCash(mulDec(fWt, goldRate));

        const newLot = await tx.inventoryLot.create({
          data: {
            tenantId,
            lot: lotCode,
            sku: lotCode,
            barcode: lotCode,
            itemName: String(itemName || job.itemName),
            category: String(category),
            metal: "Gold",
            purity: `${decNum(resolvedTunch)}%`,
            stamp: `${decNum(resolvedTunch)}%`,
            tunch: resolvedTunch,
            grossWeight: fWt,
            weight: fWt,
            lessWeight: toDec(0),
            goldFineWeight: fineVaultFwd,
            ratePerGram: goldRate,
            openingQuantity: 1,
            openingGrossWeight: fWt,
            openingNetWeight: fWt,
            status: "In Vault",
            warehouse: String(warehouse || "HQ Vault"),
            locationId: String(locationId || "MAIN_VAULT"),
            remark: String(remarks || `Finished Item received from Karigar ${currentStageObj.karigarName} (Job #${job.jobNo})`),
          },
        });

        await InventoryService.recordMovement(
          {
            tenantId,
            productId: newLot.id,
            movementType: "KARIGAR_RESTOCK",
            referenceType: "JOBWORK",
            referenceId: job.jobNo,
            quantity: 1,
            grossWeight: decNum(fWt),
            netWeight: decNum(fWt),
            tunch: decNum(resolvedTunch),
            goldFineWeight: decNum(fineVaultFwd),
            rate: decNum(goldRate),
            totalValue: decNum(totalItemValue),
            locationId: String(locationId || "MAIN_VAULT"),
            locationName: String(warehouse || "HQ Vault"),
            remarks: `Restocked Tag #${lotCode} (${decNum(fWt)}g) from Karigar ${currentStageObj.karigarName}`,
          },
          tx
        );

        const allStages = await tx.jobworkStage.findMany({ where: { jobworkId: job.id } });
        const issuedFine = toDec(job.pureGoldIssued).gt(0) ? toDec(job.pureGoldIssued) : toDec(job.fineGoldIssued);
        const totalNetKhataImpact = allStages.reduce((acc, s) => addDec(acc, s.khataImpact), toDec(0));
        const expectedFinalFine = roundMetal(addDec(issuedFine, totalNetKhataImpact));
        const varianceFine = roundMetal(subDec(fWt, expectedFinalFine));

        const reconciliation = {
          issuedFine: decNum(issuedFine),
          netAddedFine: decNum(totalNetKhataImpact.gt(0) ? totalNetKhataImpact : toDec(0)),
          netSubtractedFine: decNum(totalNetKhataImpact.lt(0) ? totalNetKhataImpact.abs() : toDec(0)),
          expectedFinalFine: decNum(expectedFinalFine),
          actualFinalFine: decNum(fWt),
          varianceFine: decNum(varianceFine),
          reconciled: Math.abs(decNum(varianceFine)) < 0.001,
          notes: `Vault received ${decNum(fWt)}g. Total Karigar Khata net impact: ${decNum(totalNetKhataImpact)}g. Variance: ${decNum(varianceFine)}g.`,
        };

        const updatedJob = await tx.jobwork.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            currentStage: 4,
            grossWeight: fWt,
            netWeight: fWt,
            touchPurity: resolvedTunch,
            fineGoldReturned: fineVaultFwd,
            savedLotId: newLot.id,
            returnDate: formatIsoDate(new Date()),
            currentJobMaterialGross: toDec(0),
            reconciliation,
          },
        });

        await syncJobworkLedgerEntries(updatedJob, tx);

        const [refreshedJob, refreshedLot] = await Promise.all([
          tx.jobwork.findUnique({
            where: { id: job.id },
            include: { stages: { orderBy: { stageNo: "asc" } }, stageChallans: true, stoneDetails: true },
          }),
          tx.inventoryLot.findUnique({ where: { id: newLot.id } }),
        ]);

        return { job: refreshedJob, lot: refreshedLot, lotCode, reconciliation };
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({
      message: `Jobwork ${job.jobNo} completed and received into Vault under Tag #${result.lotCode}`,
      jobwork: serializeJobwork(result.job),
      inventoryLot: serializeInventoryLot(result.lot),
      reconciliation: result.reconciliation,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const getJobworkReconciliation = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const job = await findJobByIdOrNo(tenantId, String(req.params.id));
    if (!job) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }

    if (
      req.user?.role === "KARIGAR" &&
      req.user.karigarId &&
      job.karigarId !== req.user.karigarId &&
      job.karigar2Id !== req.user.karigarId &&
      job.karigar3Id !== req.user.karigarId
    ) {
      res.status(403).json({ error: "Access denied for this jobwork" });
      return;
    }

    const ledgerEntries = await prisma.karigarMetalLedger.findMany({
      where: {
        tenantId,
        isCancelled: false,
        OR: [{ jobId: job.id }, { jobNumber: job.jobNo }],
      },
      orderBy: { createdAt: "asc" },
    });

    const sJob = serializeJobwork(job)!;
    res.json({
      jobwork: sJob,
      stages: sJob.stages || [],
      reconciliation: sJob.reconciliation || {},
      auditLedger: ledgerEntries.map(serializeKarigarMetalLedger),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const syncAllJobs = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const jobs = await prisma.jobwork.findMany({ where: { tenantId, isCancelled: false } });
    for (const j of jobs) {
      await syncJobworkLedgerEntries(j);
    }
    res.json({ message: `Successfully synchronized ${jobs.length} jobworks across universal and karigar ledgers.` });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
