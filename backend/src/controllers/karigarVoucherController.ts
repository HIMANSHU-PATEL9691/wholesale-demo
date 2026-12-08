import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { LedgerService } from "../services/LedgerService";
import { InventoryService } from "../services/InventoryService";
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
import { serializeKarigarVoucher, serializeInventoryLot } from "../utils/serializer";

async function findKarigarRef(tenantId: string, karigarId?: string, karigarName?: string, db: DbClient = prisma) {
  if (karigarId) {
    if (isUuid(karigarId)) {
      const k = await db.karigar.findFirst({ where: { id: karigarId, tenantId } });
      if (k) return k;
    }
    const kByCode = await db.karigar.findFirst({
      where: { tenantId, code: { equals: String(karigarId).trim(), mode: "insensitive" } },
    });
    if (kByCode) return kByCode;
  }
  if (karigarName && String(karigarName).trim()) {
    return db.karigar.findFirst({
      where: { tenantId, name: { equals: String(karigarName).trim(), mode: "insensitive" } },
    });
  }
  return null;
}

async function resolveVoucherLot(tenantId: string, lotRef?: string | null, itemName?: string, db: DbClient = prisma) {
  const ref = String(lotRef || "").trim();
  if (ref) {
    if (isUuid(ref)) {
      const lot = await db.inventoryLot.findFirst({ where: { id: ref, tenantId } });
      if (lot) return lot;
    }
    const byCode = await db.inventoryLot.findFirst({
      where: { tenantId, OR: [{ lot: ref }, { sku: ref }, { barcode: ref }] },
    });
    if (byCode) return byCode;
  }
  if (itemName && itemName.trim()) {
    return db.inventoryLot.findFirst({
      where: {
        tenantId,
        itemName: { equals: itemName.trim(), mode: "insensitive" },
        currentNetWeight: { gt: 0 },
      },
    });
  }
  return null;
}

export const getVouchers = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { karigarId, voucherType, party } = req.query;

    const where: Prisma.KarigarVoucherWhereInput = { tenantId, isCancelled: false };
    if (req.user?.role === "KARIGAR") {
      if (!req.user.karigarId) {
        res.json([]);
        return;
      }
      where.karigarId = req.user.karigarId;
    } else if (karigarId) {
      if (isUuid(String(karigarId))) where.karigarId = String(karigarId);
      else where.karigar = { code: String(karigarId) };
    }

    if (voucherType) where.voucherType = String(voucherType);
    if (party) where.karigarName = String(party);

    const vouchers = await prisma.karigarVoucher.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    res.json(vouchers.map(serializeKarigarVoucher));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createIssueVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      series = "STK ISSUE M",
      billNo,
      date,
      karigarId,
      karigarName,
      isFinalVoucher = true,
      narration = "",
      items = [],
    } = req.body;

    if (!karigarId && !karigarName) {
      res.status(400).json({ error: "Karigar / Party selection is required" });
      return;
    }

    const { date: safeDateObj, dateStr: voucherDate } = parseSafeDate(date);
    const actor = req.user?.name || "System Admin";

    const saved = await prisma.$transaction(
      async (tx) => {
        const karigar = await findKarigarRef(tenantId, karigarId, karigarName, tx);
        if (!karigar) {
          throw new Error("Karigar profile not found. Please create a Karigar profile before issuing vouchers.");
        }

        const partyName = karigar.name;
        const kId = karigar.id;

        let finalBillNo = String(billNo || "").trim();
        if (!finalBillNo) {
          const seq = await SequenceService.nextSequence(tenantId, "IVL", "", tx);
          finalBillNo = `IVL\\${seq}`;
        }

        let totalGrossWeight = toDec(0);
        let totalLessWeight = toDec(0);
        let totalNetWeight = toDec(0);
        let totalDiamondWeight = toDec(0);
        let totalDiamondPcs = 0;
        let totalFineGold = toDec(0);
        let totalLabour = toDec(0);
        let totalAmount = toDec(0);

        const processedItems: any[] = [];
        for (const item of Array.isArray(items) ? items : []) {
          const gross = roundMetal(item.grossWeight ?? item.wt ?? 0);
          const less = roundMetal(item.lessWeight ?? 0);
          const net = maxDec(0, roundMetal(subDec(gross, less)));
          const tunch = roundPurity(item.tunch ?? item.tounch ?? item.touch ?? item.purity ?? 0);
          const wstg = roundPurity(item.wastage ?? 0);
          const diaWt = roundMetal(item.diamondWeight ?? 0);
          const pcs = Number(item.pieces ?? item.pc ?? 0);
          const lbr = roundCash(item.labour ?? 0);

          const rawFine = item.fineGold ?? item.fine;
          const fine =
            rawFine !== undefined && rawFine !== null && toDec(rawFine).gt(0)
              ? roundMetal(rawFine)
              : calcFineWeight(net, tunch, wstg);
          const rowTotal = roundCash(item.total ?? 0);

          totalGrossWeight = addDec(totalGrossWeight, gross);
          totalLessWeight = addDec(totalLessWeight, less);
          totalNetWeight = addDec(totalNetWeight, net);
          totalDiamondWeight = addDec(totalDiamondWeight, diaWt);
          totalDiamondPcs += pcs;
          totalFineGold = addDec(totalFineGold, fine);
          totalLabour = addDec(totalLabour, lbr);
          totalAmount = addDec(totalAmount, rowTotal);

          const sourceLotRef = String(item.sourceLotId || "").trim();
          const matchedSource = sourceLotRef ? await resolveVoucherLot(tenantId, sourceLotRef, undefined, tx) : null;

          processedItems.push({
            sourceLotId: matchedSource ? matchedSource.id : null,
            sourceLotCode: sourceLotRef,
            tagNo: String(item.tagNo || ""),
            itemName: String(item.itemName || item.name || "Gold Item"),
            category: String(item.category || "Gold Jewellery"),
            pieces: pcs,
            remarks: String(item.remarks || ""),
            stamp: String(item.stamp || "24K"),
            grossWeight: gross,
            lessWeight: less,
            netWeight: net,
            tunch,
            wastage: wstg,
            rate: roundCash(item.rate ?? 0),
            diamondWeight: diaWt,
            labour: lbr,
            calcOn: String(item.calcOn || "Wt"),
            fineGold: fine,
            total: rowTotal,
          });
        }

        const lastBalance = toDec(karigar.fineGoldKhata);
        const netBalance = roundMetal(addDec(lastBalance, totalFineGold));
        const openingDiaWeight = toDec(karigar.diamondKhataCarats);
        const closingDiaWeight = roundMetal(addDec(openingDiaWeight, totalDiamondWeight));
        const openingDiaPcs = karigar.diamondKhataPcs || 0;
        const closingDiaPcs = openingDiaPcs + totalDiamondPcs;

        const createdVoucher = await tx.karigarVoucher.create({
          data: {
            tenantId,
            voucherType: "ISSUE",
            series: String(series),
            billNo: finalBillNo,
            date: safeDateObj,
            karigarId: kId,
            karigarName: partyName,
            groupName: "KARIGAR",
            isFinalVoucher: Boolean(isFinalVoucher),
            narration: String(narration),
            totalGrossWeight: roundMetal(totalGrossWeight),
            totalLessWeight: roundMetal(totalLessWeight),
            totalNetWeight: roundMetal(totalNetWeight),
            totalDiamondWeight: roundMetal(totalDiamondWeight),
            totalDiamondPcs,
            totalFineGold: roundMetal(totalFineGold),
            totalLabour: roundCash(totalLabour),
            totalAmount: roundCash(totalAmount),
            lastBalance,
            netBalance,
            openingDiaWeight,
            closingDiaWeight,
            openingDiaPcs,
            closingDiaPcs,
            createdBy: actor,
            items: { create: processedItems },
          },
          include: { items: true },
        });

        await tx.karigar.update({
          where: { id: kId },
          data: {
            fineGoldKhata: netBalance,
            diamondKhataCarats: closingDiaWeight,
            diamondKhataPcs: closingDiaPcs,
            goldIssued: roundMetal(addDec(karigar.goldIssued, totalFineGold)),
            jobCount: karigar.jobCount + 1,
          },
        });

        for (const it of processedItems) {
          const targetLot = await resolveVoucherLot(
            tenantId,
            it.sourceLotId || it.sourceLotCode || it.tagNo,
            it.itemName,
            tx
          );
          if (targetLot) {
            const issueGross = decNum(it.grossWeight);
            const issueNet = decNum(it.netWeight) || issueGross;
            await InventoryService.recordMovement(
              {
                tenantId,
                productId: targetLot.id,
                movementType: "KARIGAR_ISSUE",
                referenceType: "KARIGAR_VOUCHER",
                referenceId: finalBillNo,
                quantity: it.pieces || 0,
                grossWeight: issueGross,
                netWeight: issueNet,
                rate: decNum(targetLot.ratePerGram),
                totalValue: decNum(roundCash(mulDec(targetLot.ratePerGram, issueNet))),
                locationId: targetLot.locationId || "MAIN_VAULT",
                locationName: targetLot.warehouse || "HQ Vault",
                userName: actor,
                remarks: `Issued to Karigar ${partyName} (Voucher ${finalBillNo})`,
                allowNegativeStock: true,
              },
              tx
            );
          }
        }

        await tx.ledgerEntry.create({
          data: {
            tenantId,
            date: safeDateObj,
            voucher: finalBillNo,
            vno: finalBillNo,
            partyType: "KARIGAR",
            karigarId: kId,
            partyId: kId,
            party: partyName,
            account: "FINE GOLD ISSUE A/C",
            particulars: `Issue Voucher ${finalBillNo} — Issued ${decNum(totalFineGold).toFixed(3)}g Fine Gold & ${decNum(totalDiamondWeight)} ct Diamonds`,
            debit: roundCash(totalAmount),
            goldDebit: roundMetal(totalFineGold),
            credit: toDec(0),
            balance: netBalance,
            voucherType: "Fine Gold Issue",
            sourceType: "KARIGAR_ISSUE",
            sourceId: createdVoucher.id,
            itemDetails: processedItems.map((p) => ({
              ...p,
              grossWeight: decNum(p.grossWeight),
              netWeight: decNum(p.netWeight),
              fineGold: decNum(p.fineGold),
            })),
            createdBy: actor,
          },
        });

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "KARIGAR",
            subModule: "KARIGAR_ISSUE_VOUCHER",
            transactionType: "KARIGAR_ISSUE",
            transactionDate: safeDateObj,
            dateStr: voucherDate,
            referenceType: "KARIGAR_VOUCHER",
            referenceId: createdVoucher.id,
            referenceNumber: finalBillNo,
            partyType: "Karigar",
            partyId: kId,
            partyName,
            grossWeight: decNum(totalGrossWeight),
            netWeight: decNum(totalNetWeight),
            fineWeight: decNum(totalFineGold),
            outFineWeight: decNum(totalFineGold),
            outWeight: decNum(totalNetWeight),
            totalAmount: decNum(totalAmount),
            debitAmount: decNum(totalAmount),
            performedBy: actor,
            notes: `Karigar Issue Voucher #${finalBillNo} for ${partyName}`,
            remarks: `Fine Gold: ${decNum(totalFineGold).toFixed(3)}g, Diamonds: ${decNum(totalDiamondWeight)} ct`,
          },
          tx
        );

        await LedgerService.logAudit(
          {
            tenantId,
            user: actor,
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "CREATE",
            module: "KARIGAR",
            recordId: finalBillNo,
            recordTitle: `Karigar Issue Voucher ${finalBillNo}`,
            newValue: serializeKarigarVoucher(createdVoucher),
          },
          tx
        );

        return createdVoucher;
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializeKarigarVoucher(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createReceiveVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      series = "STK RECEIVE M",
      billNo,
      date,
      karigarId,
      karigarName,
      isFinalVoucher = true,
      narration = "",
      items = [],
    } = req.body;

    if (!karigarId && !karigarName) {
      res.status(400).json({ error: "Karigar / Party selection is required" });
      return;
    }

    const { date: safeDateObj } = parseSafeDate(date);
    const actor = req.user?.name || "System Admin";

    const saved = await prisma.$transaction(
      async (tx) => {
        const karigar = await findKarigarRef(tenantId, karigarId, karigarName, tx);
        if (!karigar) {
          throw new Error("Karigar profile not found. Please create a Karigar profile before receiving items.");
        }

        const partyName = karigar.name;
        const kId = karigar.id;

        let finalBillNo = String(billNo || "").trim();
        if (!finalBillNo) {
          const seq = await SequenceService.nextSequence(tenantId, "RVL", "", tx);
          finalBillNo = `RVL\\${seq}`;
        }

        let totalGrossWeight = toDec(0);
        let totalLessWeight = toDec(0);
        let totalNetWeight = toDec(0);
        let totalDiamondWeight = toDec(0);
        let totalDiamondPcs = 0;
        let totalFineGold = toDec(0);
        let totalLabour = toDec(0);
        let totalAmount = toDec(0);

        const processedItems: any[] = [];
        for (const item of Array.isArray(items) ? items : []) {
          const gross = roundMetal(item.grossWeight ?? 0);
          const less = roundMetal(item.lessWeight ?? 0);
          const net = maxDec(0, roundMetal(subDec(gross, less)));
          const tunch = roundPurity(item.tunch ?? 0);
          const wstg = roundPurity(item.wastage ?? 0);
          const diaWt = roundMetal(item.diamondWeight ?? 0);
          const pcs = Number(item.pieces ?? 0);
          const lbr = roundCash(item.labour ?? 0);

          const rawFine = item.fineGold;
          const fine =
            rawFine !== undefined && rawFine !== null && toDec(rawFine).gt(0)
              ? roundMetal(rawFine)
              : tunch.gt(0)
              ? calcFineWeight(net, tunch, wstg)
              : toDec(0);
          const rowTotal = roundCash(item.total ?? 0);

          totalGrossWeight = addDec(totalGrossWeight, gross);
          totalLessWeight = addDec(totalLessWeight, less);
          totalNetWeight = addDec(totalNetWeight, net);
          totalDiamondWeight = addDec(totalDiamondWeight, diaWt);
          totalDiamondPcs += pcs;
          totalFineGold = addDec(totalFineGold, fine);
          totalLabour = addDec(totalLabour, lbr);
          totalAmount = addDec(totalAmount, rowTotal);

          processedItems.push({
            tagNo: String(item.tagNo || ""),
            itemName: String(item.itemName || "Gold Ornament"),
            category: String(item.category || "Gold Jewellery"),
            pieces: pcs,
            remarks: String(item.remarks || ""),
            stamp: String(item.stamp || "18K"),
            grossWeight: gross,
            lessWeight: less,
            netWeight: net,
            tunch,
            wastage: wstg,
            rate: roundCash(item.rate ?? 0),
            diamondWeight: diaWt,
            labour: lbr,
            calcOn: String(item.calcOn || "Wt"),
            fineGold: fine,
            total: rowTotal,
          });
        }

        const lastBalance = toDec(karigar.fineGoldKhata);
        const netBalance = roundMetal(subDec(lastBalance, totalFineGold));
        const openingDiaWeight = toDec(karigar.diamondKhataCarats);
        const closingDiaWeight = roundMetal(subDec(openingDiaWeight, totalDiamondWeight));
        const openingDiaPcs = karigar.diamondKhataPcs || 0;
        const closingDiaPcs = openingDiaPcs - totalDiamondPcs;

        const createdVoucher = await tx.karigarVoucher.create({
          data: {
            tenantId,
            voucherType: "RECEIVE",
            series: String(series),
            billNo: finalBillNo,
            date: safeDateObj,
            karigarId: kId,
            karigarName: partyName,
            groupName: "KARIGAR",
            isFinalVoucher: Boolean(isFinalVoucher),
            narration: String(narration),
            totalGrossWeight: roundMetal(totalGrossWeight),
            totalLessWeight: roundMetal(totalLessWeight),
            totalNetWeight: roundMetal(totalNetWeight),
            totalDiamondWeight: roundMetal(totalDiamondWeight),
            totalDiamondPcs,
            totalFineGold: roundMetal(totalFineGold),
            totalLabour: roundCash(totalLabour),
            totalAmount: roundCash(totalAmount),
            lastBalance,
            netBalance,
            openingDiaWeight,
            closingDiaWeight,
            openingDiaPcs,
            closingDiaPcs,
            createdBy: actor,
            items: { create: processedItems },
          },
          include: { items: true },
        });

        await tx.karigar.update({
          where: { id: kId },
          data: {
            fineGoldKhata: netBalance,
            diamondKhataCarats: maxDec(0, closingDiaWeight),
            diamondKhataPcs: Math.max(0, closingDiaPcs),
            goldReturned: roundMetal(addDec(karigar.goldReturned, totalFineGold)),
          },
        });

        // Auto-create finished InventoryLots for received items and log PRODUCTION_IN movement
        for (const it of processedItems) {
          if (toDec(it.netWeight).gt(0)) {
            const seq = await SequenceService.nextSequence(tenantId, "LOT-REC", "", tx);
            const lotNo = `LOT-REC-${202600 + seq}`;
            const itemTunch = toDec(it.tunch).gt(0) ? toDec(it.tunch) : toDec(91.6);
            const itemWstg = toDec(it.wastage);
            const itemEffTouch = roundPurity(addDec(itemTunch, itemWstg));
            const fineWeight = toDec(it.fineGold).gt(0)
              ? toDec(it.fineGold)
              : calcFineWeight(it.netWeight, itemTunch, itemWstg);
            const pcsCount = it.pieces || 1;
            const ratePerGram = toDec(it.rate);
            const isCashLabour = it.calcOn === "Amt" || it.calcOn === "Wt" || it.calcOn === "Pc";
            const labourVal = isCashLabour ? toDec(it.labour) : toDec(0);
            const calcLbrTotal = it.calcOn === "Pc" ? mulDec(pcsCount, labourVal) : mulDec(it.netWeight, labourVal);
            const totalVal = toDec(it.total).gt(0)
              ? toDec(it.total)
              : ratePerGram.gt(0)
              ? roundCash(addDec(mulDec(it.netWeight, ratePerGram), calcLbrTotal))
              : toDec(0);

            const lot = await tx.inventoryLot.create({
              data: {
                tenantId,
                lot: lotNo,
                sku: lotNo,
                barcode: lotNo,
                itemName: it.itemName,
                category: it.category || (it.itemName.toLowerCase().includes("fine") ? "Bullion" : "Gold Jewellery"),
                metal: `Gold ${it.stamp || "22K"}`,
                purity: `${decNum(itemEffTouch)}% (${it.stamp || "22K"})`,
                stamp: it.stamp || "22K",
                tunch: itemEffTouch,
                wstg: itemWstg,
                weight: toDec(0),
                grossWeight: toDec(0),
                lessWeight: it.lessWeight,
                currentNetWeight: toDec(0),
                currentGrossWeight: toDec(0),
                pieces: 0,
                availableQuantity: 0,
                openingQuantity: pcsCount,
                openingGrossWeight: it.grossWeight,
                openingNetWeight: it.netWeight,
                goldFineWeight: fineWeight,
                ratePerGram,
                labourRate: labourVal,
                labourOn: it.calcOn || "Wt",
                currentStockValue: totalVal,
                openingValue: totalVal,
                warehouse: "HQ Vault",
                locationId: "MAIN_VAULT",
                supplier: `Karigar Receive (${partyName} — ${finalBillNo})`,
                status: "In Stock",
                remark: `Received from Karigar ${partyName} via Voucher ${finalBillNo} (Tunch: ${decNum(it.tunch)}%, Wstg: ${decNum(it.wastage)}%)`,
              },
            });

            await InventoryService.recordMovement(
              {
                tenantId,
                productId: lot.id,
                movementType: "PRODUCTION_IN",
                referenceType: "KARIGAR_VOUCHER",
                referenceId: finalBillNo,
                quantity: pcsCount,
                grossWeight: decNum(it.grossWeight),
                netWeight: decNum(it.netWeight),
                tunch: decNum(itemEffTouch),
                goldFineWeight: decNum(fineWeight),
                rate: decNum(ratePerGram),
                totalValue: decNum(totalVal),
                locationId: "MAIN_VAULT",
                locationName: "HQ Vault",
                userName: actor,
                remarks: `Received from Karigar ${partyName} (${finalBillNo})`,
              },
              tx
            );
          }
        }

        await tx.ledgerEntry.create({
          data: {
            tenantId,
            date: safeDateObj,
            voucher: finalBillNo,
            vno: finalBillNo,
            partyType: "KARIGAR",
            karigarId: kId,
            partyId: kId,
            party: partyName,
            account: "FINE GOLD RECEIVE A/C",
            particulars: `Receive Voucher ${finalBillNo} — Received ${decNum(totalFineGold).toFixed(3)}g Fine Gold & ${decNum(totalDiamondWeight)} ct Diamonds`,
            debit: toDec(0),
            credit: roundMetal(totalFineGold),
            goldCredit: roundMetal(totalFineGold),
            balance: netBalance,
            voucherType: "Fine Gold Receive",
            sourceType: "KARIGAR_RECEIVE",
            sourceId: createdVoucher.id,
            createdBy: actor,
          },
        });

        await LedgerService.logAudit(
          {
            tenantId,
            user: actor,
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "CREATE",
            module: "KARIGAR",
            recordId: finalBillNo,
            recordTitle: `Karigar Receive Voucher ${finalBillNo}`,
            newValue: serializeKarigarVoucher(createdVoucher),
          },
          tx
        );

        return createdVoucher;
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializeKarigarVoucher(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createMultiKarigarProductionSettle = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const {
      date,
      series = "STK RECEIVE M",
      itemName = "HAR",
      stamp = "22K",
      category = "Gold Jewellery",
      pieces = 0,
      destinationVault = "HQ Vault",
      narration = "",
      karigar1,
      karigar2,
      karigar3,
      items: incomingItems,
    } = req.body;

    if (!karigar1 || (!karigar1.karigarId && !karigar1.karigarName)) {
      res.status(400).json({ error: "1st Karigar (Goldsmith / Ghadai) selection is required" });
      return;
    }

    const { date: safeDateObj, dateStr: voucherDate } = parseSafeDate(date);
    const actor = req.user?.name || "System Admin";

    const responsePayload = await prisma.$transaction(
      async (tx) => {
        const k1Doc = await findKarigarRef(tenantId, karigar1.karigarId, karigar1.karigarName, tx);
        if (!k1Doc) {
          throw new Error("1st Karigar profile not found. Please create or select a valid artisan.");
        }

        const k2Doc =
          karigar2 && (karigar2.karigarId || karigar2.karigarName)
            ? await findKarigarRef(tenantId, karigar2.karigarId, karigar2.karigarName, tx)
            : null;
        const k3Doc =
          karigar3 && (karigar3.karigarId || karigar3.karigarName)
            ? await findKarigarRef(tenantId, karigar3.karigarId, karigar3.karigarName, tx)
            : null;

        const baseSeq = await SequenceService.nextSequence(tenantId, "RVL-MK", "", tx);
        const mainBillNo = `RVL-MK\\${baseSeq}`;
        const billNoK1 = `${mainBillNo}-K1`;

        const createdVouchers: any = {};

        let normalizedItems: Array<{
          itemName: string;
          stamp: string;
          category: string;
          baseGoldWeight: number;
          tunch: number;
          labWastage: number;
          effectiveTouch: number;
          fineGold: number;
          pieces: number;
          stoneWeight: number;
          grossWeight: number;
          netWeight: number;
          remarks: string;
        }> = [];

        if (Array.isArray(incomingItems) && incomingItems.length > 0) {
          normalizedItems = incomingItems.map((it: any, idx: number) => {
            const iName = String(it.itemName || itemName || `ITEM-${idx + 1}`).toUpperCase().trim();
            const iStamp = String(it.stamp || stamp || "22K");
            const iCategory = String(it.category || category || "Gold Jewellery");
            const iBase = Number(it.baseGoldWeight || 0) > 0 ? Number(it.baseGoldWeight) : Number(it.netWeight || it.grossWeight || 0);
            const iTunch = Number(it.tunch) || 0;
            const iLab = Number(it.labWastage ?? it.lab ?? it.wastage) || 0;
            const iEff = it.effectiveTouch ? Number(it.effectiveTouch) : iTunch + iLab;
            const iStone = Number(it.stoneWeight) || 0;
            const iGross = Number(it.grossWeight) > 0 ? Number(it.grossWeight) : iBase + iStone;
            const iNet = Number(it.netWeight) > 0 ? Number(it.netWeight) : Math.max(0, iGross - iStone);
            const iFine = Number(it.fineGold) > 0 ? Number(it.fineGold) : decNum(calcFineWeight(iNet, iTunch, iLab));
            const iPieces = Number(it.pieces) || 1;
            return {
              itemName: iName,
              stamp: iStamp,
              category: iCategory,
              baseGoldWeight: iBase,
              tunch: iTunch,
              labWastage: iLab,
              effectiveTouch: iEff,
              fineGold: iFine,
              pieces: iPieces,
              stoneWeight: iStone,
              grossWeight: iGross,
              netWeight: iNet,
              remarks: String(it.remarks || `Item ${idx + 1}: ${iName}`),
            };
          });
        } else {
          const k1Base = Number(karigar1.baseGoldWeight) || 0;
          const k1Tunch = Number(karigar1.tunch) || 0;
          const k1Lab = Number(karigar1.labWastage ?? karigar1.lab) || 0;
          const k1Eff = k1Tunch + k1Lab;
          const k1Fine = Number(karigar1.fineGold) > 0 ? Number(karigar1.fineGold) : decNum(calcFineWeight(k1Base, k1Tunch, k1Lab));
          const k2Stone = Number(karigar2?.stoneWeight) || 0;
          const kGross = Number(karigar2?.totalGrossWeight) || k1Base + k2Stone;
          const kPieces = pieces === "" || pieces === undefined ? 1 : Number(pieces) || 1;

          normalizedItems = [
            {
              itemName: String(itemName || "GOLD ORNAMENT").toUpperCase().trim(),
              stamp: String(stamp || "22K"),
              category: String(category || "Gold Jewellery"),
              baseGoldWeight: k1Base,
              tunch: k1Tunch,
              labWastage: k1Lab,
              effectiveTouch: k1Eff,
              fineGold: k1Fine,
              pieces: kPieces,
              stoneWeight: k2Stone,
              grossWeight: kGross,
              netWeight: k1Base,
              remarks: `Single Item Production: ${itemName}`,
            },
          ];
        }

        const totalK1BaseWt = roundMetal(normalizedItems.reduce((sum, it) => addDec(sum, it.baseGoldWeight), toDec(0)));
        const totalK1FineGold = roundMetal(normalizedItems.reduce((sum, it) => addDec(sum, it.fineGold), toDec(0)));

        // STAGE 1: K1
        const skipStage1Credit = Boolean(
          req.body.skipStage1Credit || req.body.alreadyReceivedFromK1 || Number(req.body.startStage) >= 2
        );
        let k1BalanceNow = toDec(k1Doc.fineGoldKhata);

        if (!skipStage1Credit) {
          const k1Items = normalizedItems.map((it, idx) => ({
            tagNo: `${billNoK1}-${idx + 1}`,
            itemName: it.itemName,
            category: it.category,
            stamp: it.stamp,
            grossWeight: roundMetal(it.baseGoldWeight),
            netWeight: roundMetal(it.baseGoldWeight),
            lessWeight: toDec(0),
            tunch: roundPurity(it.tunch),
            wastage: roundPurity(it.labWastage),
            fineGold: roundMetal(it.fineGold),
            rate: toDec(0),
            labour: toDec(0),
            calcOn: "%",
            total: toDec(0),
            pieces: it.pieces,
            remarks: `Stage 1 Return: ${it.itemName} (${it.baseGoldWeight}g @ ${it.tunch}T + ${it.labWastage}% Lab = ${it.fineGold}g Fine credited to ${k1Doc.name})`,
          }));

          const k1LastBal = k1BalanceNow;
          const k1NetBal = roundMetal(subDec(k1LastBal, totalK1FineGold));
          const isStage1Only = Number(req.body.saveOnlyStage) === 1;

          const savedVchK1 = await tx.karigarVoucher.create({
            data: {
              tenantId,
              voucherType: "RECEIVE",
              series: String(series),
              billNo: billNoK1,
              date: safeDateObj,
              karigarId: k1Doc.id,
              karigarName: k1Doc.name,
              groupName: "KARIGAR",
              isFinalVoucher: !isStage1Only,
              isPendingStage: isStage1Only,
              stageStatus: isStage1Only ? "STAGE1_SAVED" : "COMPLETED",
              narration:
                narration ||
                `Multi-Stage Karigar Production: Stage 1 Goldsmith Return (${normalizedItems.length} items, total ${decNum(totalK1BaseWt)}g base gold). Credited ${decNum(totalK1FineGold)}g Fine Gold to ${k1Doc.name}.`,
              totalGrossWeight: totalK1BaseWt,
              totalLessWeight: toDec(0),
              totalNetWeight: totalK1BaseWt,
              totalFineGold: totalK1FineGold,
              totalLabour: toDec(0),
              totalAmount: toDec(0),
              lastBalance: k1LastBal,
              netBalance: k1NetBal,
              createdBy: actor,
              items: { create: k1Items },
            },
            include: { items: true },
          });

          createdVouchers.karigar1 = serializeKarigarVoucher(savedVchK1);
          k1BalanceNow = k1NetBal;

          await tx.karigar.update({
            where: { id: k1Doc.id },
            data: {
              fineGoldKhata: k1NetBal,
              goldReturned: roundMetal(addDec(k1Doc.goldReturned, totalK1FineGold)),
            },
          });

          await tx.ledgerEntry.create({
            data: {
              tenantId,
              date: safeDateObj,
              voucher: billNoK1,
              vno: billNoK1,
              partyType: "KARIGAR",
              karigarId: k1Doc.id,
              partyId: k1Doc.id,
              party: k1Doc.name,
              account: "FINE GOLD RECEIVE A/C",
              particulars: `Receive Voucher ${billNoK1} — Stage 1 Goldsmith Return (${normalizedItems.map((i) => i.itemName).join(", ")}) — ${decNum(totalK1FineGold)}g Fine Gold credited`,
              debit: toDec(0),
              credit: totalK1FineGold,
              goldCredit: totalK1FineGold,
              balance: k1NetBal,
              voucherType: "Fine Gold Receive",
              sourceType: "KARIGAR_RECEIVE",
              sourceId: savedVchK1.id,
              createdBy: actor,
            },
          });

          await LedgerService.recordTransaction(
            {
              tenantId,
              module: "KARIGAR",
              subModule: "STAGE1_GOLDSMITH_RECEIVE",
              transactionType: "KARIGAR_RECEIVE",
              transactionDate: safeDateObj,
              dateStr: voucherDate,
              referenceType: "KARIGAR_VOUCHER",
              referenceId: savedVchK1.id,
              referenceNumber: billNoK1,
              partyType: "Karigar",
              partyId: k1Doc.id,
              partyName: k1Doc.name,
              grossWeight: decNum(totalK1BaseWt),
              netWeight: decNum(totalK1BaseWt),
              fineWeight: decNum(totalK1FineGold),
              inFineWeight: decNum(totalK1FineGold),
              inWeight: decNum(totalK1BaseWt),
              totalAmount: 0,
              performedBy: actor,
              notes: `Stage 1 Return: ${normalizedItems.map((i) => i.itemName).join(", ")} from ${k1Doc.name} (${decNum(totalK1FineGold)}g Fine Gold credited)`,
            },
            tx
          );
        } else {
          createdVouchers.karigar1 = {
            skipped: true,
            karigarName: k1Doc.name,
            reason: "Already credited in Stage 1 profile save",
          };
        }

        if (Number(req.body.saveOnlyStage) === 1) {
          return {
            success: true,
            message: `Saved successfully in Karigar 1 (${k1Doc.name}) profile! ${decNum(totalK1FineGold).toFixed(3)}g Fine Gold credited.`,
            data: {
              mainBillNo,
              stageCompleted: 1,
              vouchers: createdVouchers,
              k1Doc: {
                id: k1Doc.id,
                name: k1Doc.name,
                fineGoldBalance: decNum(k1BalanceNow),
              },
              items: normalizedItems,
            },
          };
        }

        // STAGE 2: K2 (Stone Setting)
        let totalK2ExtraWt = toDec(0);
        let totalK2FineCredit = toDec(0);
        const skipStage2Credit = Boolean(req.body.skipStage2Credit || Number(req.body.startStage) >= 3);

        if (k2Doc && karigar2) {
          const explicitExtra = toDec(karigar2.stoneWeight || 0);
          const k2TotalGross = toDec(karigar2.totalGrossWeight || 0);
          const computedExtra = k2TotalGross.gt(0) ? maxDec(0, subDec(k2TotalGross, totalK1BaseWt)) : toDec(0);
          const itemSumExtra = normalizedItems.reduce((s, it) => addDec(s, it.stoneWeight || 0), toDec(0));

          totalK2ExtraWt = explicitExtra.gt(0) ? explicitExtra : itemSumExtra.gt(0) ? itemSumExtra : computedExtra;
          totalK2FineCredit = toDec(karigar2.fineGoldCredit).gt(0) ? roundMetal(karigar2.fineGoldCredit) : roundMetal(totalK2ExtraWt);

          if (!skipStage2Credit) {
            const billNoK2 = `${mainBillNo}-K2`;
            const k2Items = normalizedItems.map((it, idx) => {
              const itemStone = it.stoneWeight > 0 ? toDec(it.stoneWeight) : divDec(totalK2ExtraWt, normalizedItems.length || 1);
              return {
                tagNo: `${billNoK2}-${idx + 1}`,
                itemName: `${it.itemName} (Stone & Jadau Setting)`,
                category: "Stones / Setting",
                stamp: it.stamp,
                grossWeight: roundMetal(itemStone),
                netWeight: roundMetal(itemStone),
                lessWeight: toDec(0),
                tunch: toDec(100),
                wastage: toDec(0),
                fineGold: roundMetal(itemStone),
                rate: toDec(0),
                labour: toDec(0),
                calcOn: "Wt",
                total: toDec(0),
                pieces: it.pieces,
                remarks: `Stage 2 Stone/Setting: +${decNum(itemStone).toFixed(3)}g extra stone weight added to ${it.itemName}`,
              };
            });

            const k2LastBal = toDec(k2Doc.fineGoldKhata);
            const k2NetBal = roundMetal(subDec(k2LastBal, totalK2FineCredit));

            const savedVchK2 = await tx.karigarVoucher.create({
              data: {
                tenantId,
                voucherType: "RECEIVE",
                series: String(series),
                billNo: billNoK2,
                date: safeDateObj,
                karigarId: k2Doc.id,
                karigarName: k2Doc.name,
                groupName: "KARIGAR",
                isFinalVoucher: true,
                narration: `Multi-Stage Karigar Production: Stage 2 Stone/Setting. ${decNum(totalK2ExtraWt)}g stone weight added to ${normalizedItems.map((i) => i.itemName).join(", ")}. Credited ${decNum(totalK2FineCredit)}g to ${k2Doc.name}.`,
                totalGrossWeight: roundMetal(totalK2ExtraWt),
                totalLessWeight: toDec(0),
                totalNetWeight: roundMetal(totalK2ExtraWt),
                totalFineGold: totalK2FineCredit,
                totalLabour: toDec(0),
                totalAmount: toDec(0),
                lastBalance: k2LastBal,
                netBalance: k2NetBal,
                createdBy: actor,
                items: { create: k2Items },
              },
              include: { items: true },
            });

            createdVouchers.karigar2 = serializeKarigarVoucher(savedVchK2);

            await tx.karigar.update({
              where: { id: k2Doc.id },
              data: {
                fineGoldKhata: k2NetBal,
                goldReturned: roundMetal(addDec(k2Doc.goldReturned, totalK2FineCredit)),
              },
            });

            await tx.ledgerEntry.create({
              data: {
                tenantId,
                date: safeDateObj,
                voucher: billNoK2,
                vno: billNoK2,
                partyType: "KARIGAR",
                karigarId: k2Doc.id,
                partyId: k2Doc.id,
                party: k2Doc.name,
                account: "FINE GOLD RECEIVE A/C",
                particulars: `Receive Voucher ${billNoK2} — Added ${decNum(totalK2ExtraWt)}g Stone/Setting to ${normalizedItems.map((i) => i.itemName).join(", ")} (${decNum(totalK2FineCredit)}g credited to ${k2Doc.name})`,
                debit: toDec(0),
                credit: totalK2FineCredit,
                goldCredit: totalK2FineCredit,
                balance: k2NetBal,
                voucherType: "Fine Gold Receive",
                sourceType: "KARIGAR_RECEIVE",
                sourceId: savedVchK2.id,
                createdBy: actor,
              },
            });

            await LedgerService.recordTransaction(
              {
                tenantId,
                module: "KARIGAR",
                subModule: "STAGE2_STONE_SETTING_CREDIT",
                transactionType: "KARIGAR_RECEIVE",
                transactionDate: safeDateObj,
                dateStr: voucherDate,
                referenceType: "KARIGAR_VOUCHER",
                referenceId: savedVchK2.id,
                referenceNumber: billNoK2,
                partyType: "Karigar",
                partyId: k2Doc.id,
                partyName: k2Doc.name,
                grossWeight: decNum(totalK2ExtraWt),
                netWeight: decNum(totalK2ExtraWt),
                fineWeight: decNum(totalK2FineCredit),
                inFineWeight: decNum(totalK2FineCredit),
                inWeight: decNum(totalK2ExtraWt),
                totalAmount: 0,
                performedBy: actor,
                notes: `Stage 2 Stone/Setting: +${decNum(totalK2ExtraWt)}g on ${normalizedItems.map((i) => i.itemName).join(", ")} credited to ${k2Doc.name}`,
              },
              tx
            );
          } else {
            createdVouchers.karigar2 = {
              skipped: true,
              karigarName: k2Doc.name,
              reason: "Already credited in Stage 2 profile save",
            };
          }

          if (Number(req.body.saveOnlyStage) === 2) {
            return {
              success: true,
              message: `Saved successfully after Stage 2 Jadau! Credited in Karigar profile.`,
              data: {
                mainBillNo,
                stageCompleted: 2,
                vouchers: createdVouchers,
                items: normalizedItems,
              },
            };
          }
        }

        // STAGE 3: K3 (Polishing & Finishing)
        let k3WeightDiff = toDec(0);
        let k3GrossLabFine = toDec(0);
        let k3LabourFine = toDec(0);
        let k3LabourCash = toDec(0);

        if (k3Doc && karigar3) {
          const k3IncomingWt =
            Number(karigar3.incomingWeight) > 0
              ? toDec(karigar3.incomingWeight)
              : addDec(totalK1BaseWt, totalK2ExtraWt);
          const k3NewTotalWt =
            Number(karigar3.newTotalWeight) > 0
              ? toDec(karigar3.newTotalWeight)
              : Number(karigar3.itemWeight) > 0
              ? toDec(karigar3.itemWeight)
              : k3IncomingWt;
          const k3ItemWt = roundMetal(k3NewTotalWt);

          k3WeightDiff =
            karigar3.weightDifference !== undefined && karigar3.weightDifference !== null
              ? roundMetal(karigar3.weightDifference)
              : maxDec(0, roundMetal(subDec(k3IncomingWt, k3NewTotalWt)));

          const k3LabPercent = roundPurity(karigar3.labourPercent ?? karigar3.labourRate ?? 0);
          k3GrossLabFine =
            Number(karigar3.grossLabourFineGold) > 0
              ? roundMetal(karigar3.grossLabourFineGold)
              : k3LabPercent.gt(0)
              ? roundMetal(divDec(mulDec(k3NewTotalWt, k3LabPercent), 100))
              : toDec(0);

          k3LabourFine = roundMetal(subDec(k3GrossLabFine, k3WeightDiff));
          k3LabourCash = roundCash(karigar3.labourCashAmount || 0);

          let k3CurBal = toDec(k3Doc.fineGoldKhata);

          if (k3WeightDiff.gt(0)) {
            const billNoK3Issue = `${mainBillNo}-K3-DED`;
            const k3IssueItem = {
              tagNo: billNoK3Issue,
              itemName: `Polish Loss / Diff Deducted (${normalizedItems.map((i) => i.itemName).join(", ")})`,
              category: "Polishing & Finishing",
              stamp: String(stamp || "22K"),
              grossWeight: k3WeightDiff,
              netWeight: k3WeightDiff,
              lessWeight: toDec(0),
              tunch: toDec(100),
              wastage: toDec(0),
              fineGold: k3WeightDiff,
              rate: toDec(0),
              labour: toDec(0),
              calcOn: "Wt",
              total: toDec(0),
              pieces: 0,
              remarks: `Stage 3 Polishing Difference Deducted: Incoming ${decNum(k3IncomingWt)}g - Finished ${decNum(k3NewTotalWt)}g = ${decNum(k3WeightDiff)}g deducted from ${k3Doc.name}`,
            };

            const nextBal = roundMetal(addDec(k3CurBal, k3WeightDiff));
            const savedVchK3Issue = await tx.karigarVoucher.create({
              data: {
                tenantId,
                voucherType: "ISSUE",
                series: "STK ISSUE M",
                billNo: billNoK3Issue,
                date: safeDateObj,
                karigarId: k3Doc.id,
                karigarName: k3Doc.name,
                groupName: "KARIGAR",
                isFinalVoucher: true,
                narration: `Stage 3 Polishing Difference Deducted: ${decNum(k3WeightDiff)}g deducted from ${k3Doc.name}`,
                totalGrossWeight: k3WeightDiff,
                totalLessWeight: toDec(0),
                totalNetWeight: k3WeightDiff,
                totalFineGold: k3WeightDiff,
                totalLabour: toDec(0),
                totalAmount: toDec(0),
                lastBalance: k3CurBal,
                netBalance: nextBal,
                createdBy: actor,
                items: { create: [k3IssueItem] },
              },
              include: { items: true },
            });
            createdVouchers.karigar3Issue = serializeKarigarVoucher(savedVchK3Issue);
            k3CurBal = nextBal;

            await tx.ledgerEntry.create({
              data: {
                tenantId,
                date: safeDateObj,
                voucher: billNoK3Issue,
                vno: billNoK3Issue,
                partyType: "KARIGAR",
                karigarId: k3Doc.id,
                partyId: k3Doc.id,
                party: k3Doc.name,
                account: "FINE GOLD ISSUE A/C",
                particulars: `Issue Voucher ${billNoK3Issue} — Polish Loss / Difference Deducted (${decNum(k3WeightDiff)}g debited from ${k3Doc.name})`,
                debit: k3WeightDiff,
                goldDebit: k3WeightDiff,
                credit: toDec(0),
                balance: nextBal,
                voucherType: "Fine Gold Issue",
                sourceType: "KARIGAR_ISSUE",
                sourceId: savedVchK3Issue.id,
                createdBy: actor,
              },
            });

            await LedgerService.recordTransaction(
              {
                tenantId,
                module: "KARIGAR",
                subModule: "STAGE3_POLISH_DIFF_DEDUCTED",
                transactionType: "KARIGAR_ISSUE",
                transactionDate: safeDateObj,
                dateStr: voucherDate,
                referenceType: "KARIGAR_VOUCHER",
                referenceId: savedVchK3Issue.id,
                referenceNumber: billNoK3Issue,
                partyType: "Karigar",
                partyId: k3Doc.id,
                partyName: k3Doc.name,
                grossWeight: decNum(k3WeightDiff),
                netWeight: decNum(k3WeightDiff),
                fineWeight: decNum(k3WeightDiff),
                outFineWeight: decNum(k3WeightDiff),
                outWeight: decNum(k3WeightDiff),
                totalAmount: 0,
                performedBy: actor,
                notes: `Stage 3 Polish Diff Deducted: ${decNum(k3WeightDiff)}g debited from ${k3Doc.name}`,
              },
              tx
            );
          }

          if (k3GrossLabFine.gt(0) || k3WeightDiff.eq(0)) {
            const billNoK3Receive = `${mainBillNo}-K3-WRK`;
            const k3ReceiveItem = {
              tagNo: billNoK3Receive,
              itemName: `Polish Labour Work Credit (${normalizedItems.map((i) => i.itemName).join(", ")})`,
              category: "Polishing & Finishing",
              stamp: String(stamp || "22K"),
              grossWeight: k3ItemWt,
              netWeight: k3ItemWt,
              lessWeight: toDec(0),
              tunch: toDec(100),
              wastage: toDec(0),
              fineGold: k3GrossLabFine,
              rate: toDec(0),
              labour: k3LabPercent,
              calcOn: "%",
              total: k3LabourCash,
              pieces: 0,
              remarks: `Stage 3 Polish Labour Work Credited: ${decNum(k3NewTotalWt)}g finished @ ${decNum(k3LabPercent)}% = ${decNum(k3GrossLabFine)}g Fine Gold credited to ${k3Doc.name}`,
            };

            const nextBal = roundMetal(subDec(k3CurBal, k3GrossLabFine));
            const savedVchK3Receive = await tx.karigarVoucher.create({
              data: {
                tenantId,
                voucherType: "RECEIVE",
                series: "STK RECEIVE M",
                billNo: billNoK3Receive,
                date: safeDateObj,
                karigarId: k3Doc.id,
                karigarName: k3Doc.name,
                groupName: "KARIGAR",
                isFinalVoucher: true,
                narration: `Stage 3 Polish Labour Work Credited: ${decNum(k3GrossLabFine)}g Fine Gold credited to ${k3Doc.name}`,
                totalGrossWeight: k3ItemWt,
                totalLessWeight: toDec(0),
                totalNetWeight: k3ItemWt,
                totalFineGold: k3GrossLabFine,
                totalLabour: k3LabPercent,
                totalAmount: k3LabourCash,
                lastBalance: k3CurBal,
                netBalance: nextBal,
                createdBy: actor,
                items: { create: [k3ReceiveItem] },
              },
              include: { items: true },
            });
            createdVouchers.karigar3Receive = serializeKarigarVoucher(savedVchK3Receive);
            createdVouchers.karigar3 = serializeKarigarVoucher(savedVchK3Receive);
            k3CurBal = nextBal;

            await tx.ledgerEntry.create({
              data: {
                tenantId,
                date: safeDateObj,
                voucher: billNoK3Receive,
                vno: billNoK3Receive,
                partyType: "KARIGAR",
                karigarId: k3Doc.id,
                partyId: k3Doc.id,
                party: k3Doc.name,
                account: "FINE GOLD RECEIVE A/C",
                particulars: `Receive Voucher ${billNoK3Receive} — Polish Labour Work (${decNum(k3GrossLabFine)}g credited to ${k3Doc.name})`,
                debit: toDec(0),
                credit: k3GrossLabFine,
                goldCredit: k3GrossLabFine,
                balance: nextBal,
                voucherType: "Fine Gold Receive",
                sourceType: "KARIGAR_RECEIVE",
                sourceId: savedVchK3Receive.id,
                createdBy: actor,
              },
            });

            await LedgerService.recordTransaction(
              {
                tenantId,
                module: "KARIGAR",
                subModule: "STAGE3_POLISH_LABOUR_CREDIT",
                transactionType: "KARIGAR_RECEIVE",
                transactionDate: safeDateObj,
                dateStr: voucherDate,
                referenceType: "KARIGAR_VOUCHER",
                referenceId: savedVchK3Receive.id,
                referenceNumber: billNoK3Receive,
                partyType: "Karigar",
                partyId: k3Doc.id,
                partyName: k3Doc.name,
                grossWeight: decNum(k3ItemWt),
                netWeight: decNum(k3ItemWt),
                fineWeight: decNum(k3GrossLabFine),
                inFineWeight: decNum(k3GrossLabFine),
                inWeight: decNum(k3ItemWt),
                totalAmount: decNum(k3LabourCash),
                performedBy: actor,
                notes: `Stage 3 Polish Labour Work: ${decNum(k3GrossLabFine)}g credited to ${k3Doc.name}`,
              },
              tx
            );
          }

          await tx.karigar.update({
            where: { id: k3Doc.id },
            data: {
              goldIssued: roundMetal(addDec(k3Doc.goldIssued, k3WeightDiff)),
              goldReturned: roundMetal(addDec(k3Doc.goldReturned, k3GrossLabFine)),
              fineGoldKhata: k3CurBal,
              cashKhataBalance: roundCash(addDec(k3Doc.cashKhataBalance, k3LabourCash)),
            },
          });
        }

        // Inward finished lots to inventory
        const createdLots: any[] = [];
        for (const item of normalizedItems) {
          const itemGross = roundMetal(
            item.grossWeight > 0 ? item.grossWeight : item.baseGoldWeight + (item.stoneWeight || 0)
          );
          const itemLess = roundMetal(item.stoneWeight || 0);
          const itemNet = roundMetal(item.netWeight > 0 ? item.netWeight : maxDec(0, subDec(itemGross, itemLess)));
          const itemEffTouch = roundPurity(item.effectiveTouch > 0 ? item.effectiveTouch : item.tunch || 91.6);
          const itemPureFine = calcFineWeight(itemNet, itemEffTouch, 0);
          const itemPcs = item.pieces || 1;

          const lotSeq = await SequenceService.nextSequence(tenantId, "LOT-REC", "", tx);
          const lotNo = `LOT-REC-${202600 + lotSeq}`;

          const loc = await tx.stockLocation.findFirst({
            where: {
              tenantId,
              OR: [
                { name: { equals: String(destinationVault), mode: "insensitive" } },
                { locationId: "MAIN_VAULT" },
              ],
            },
            select: { id: true, locationId: true },
          });

          const newLot = await tx.inventoryLot.create({
            data: {
              tenantId,
              lot: lotNo,
              sku: lotNo,
              barcode: lotNo,
              itemName: item.itemName,
              category: item.category || category || "Gold Jewellery",
              metal: `Gold ${item.stamp || "22K"}`,
              purity: `${decNum(itemEffTouch)}% (${item.stamp || "22K"})`,
              stamp: item.stamp || "22K",
              tunch: itemEffTouch,
              wstg: roundPurity(item.labWastage || 0),
              weight: toDec(0),
              grossWeight: toDec(0),
              lessWeight: itemLess,
              currentNetWeight: toDec(0),
              currentGrossWeight: toDec(0),
              pieces: 0,
              availableQuantity: 0,
              openingQuantity: itemPcs,
              openingGrossWeight: itemGross,
              openingNetWeight: itemNet,
              goldFineWeight: itemPureFine,
              ratePerGram: toDec(0),
              labourRate: roundCash(karigar3?.labourCashAmount || 0),
              labourOn: "Wt",
              currentStockValue: toDec(0),
              openingValue: toDec(0),
              warehouse: String(destinationVault || "HQ Vault"),
              locationId: loc?.locationId || "MAIN_VAULT",
              stockLocationId: loc?.id || null,
              supplier: `Multi-Karigar Pipeline (${k1Doc.name}${k2Doc ? ` -> ${k2Doc.name}` : ""}${k3Doc ? ` -> ${k3Doc.name}` : ""})`,
              status: "In Stock",
              remark: `Multi-Stage Karigar Production: ${item.itemName} (${item.stamp || "22K"}, ${decNum(itemEffTouch)}% Tunch, ${decNum(itemGross)}g)`,
            },
          });

          await InventoryService.recordMovement(
            {
              tenantId,
              productId: newLot.id,
              movementType: "PRODUCTION_IN",
              referenceType: "KARIGAR_VOUCHER",
              referenceId: mainBillNo || billNoK1,
              quantity: itemPcs,
              grossWeight: decNum(itemGross),
              netWeight: decNum(itemNet),
              stoneWeight: decNum(itemLess),
              tunch: decNum(itemEffTouch),
              goldFineWeight: decNum(itemPureFine),
              rate: 0,
              totalValue: 0,
              locationId: newLot.locationId,
              locationName: String(destinationVault || "HQ Vault"),
              userName: actor,
              remarks: `Production inward: ${item.itemName} (${item.stamp || "22K"}, ${decNum(itemEffTouch)}% Tunch)`,
              allowNegativeStock: true,
            },
            tx
          );

          const refreshed = await tx.inventoryLot.findUnique({ where: { id: newLot.id } });
          createdLots.push(serializeInventoryLot(refreshed || newLot));
        }

        // Close any pending stage 1/2 vouchers for K1
        await tx.karigarVoucher.updateMany({
          where: { tenantId, karigarId: k1Doc.id, isPendingStage: true },
          data: { isPendingStage: false, stageStatus: "COMPLETED", isFinalVoucher: true },
        });

        return {
          success: true,
          message: `Successfully produced ${normalizedItems.length} item(s) (${normalizedItems.map((i) => `${i.itemName} ${i.grossWeight}g @ ${i.tunch}T`).join(", ")})! Credited K1 (${decNum(totalK1FineGold)}g Fine)${k2Doc ? `, K2 (+${decNum(totalK2ExtraWt)}g Stone)` : ""}${k3Doc ? `, K3 (${(decNum(k3LabourFine) * 1000).toFixed(0)}mg Polish Lab)` : ""}. Added tunch-wise to Inventory ready for sale!`,
          lot: createdLots[0] || null,
          lots: createdLots,
          vouchers: createdVouchers,
        };
      },
      { timeout: 25000, maxWait: 5000 }
    );

    res.status(201).json(responsePayload);
  } catch (error) {
    console.error("[createMultiKarigarProductionSettle Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

export const getKarigarRegisterReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { party, type, fromDate, toDate, stamp } = req.query;

    const vchWhere: Prisma.KarigarVoucherWhereInput = { tenantId, isCancelled: false };
    const jobWhere: Prisma.JobworkWhereInput = { tenantId, isCancelled: false };
    const mlWhere: Prisma.KarigarMetalLedgerWhereInput = { tenantId, isCancelled: false };

    if (req.user?.role === "KARIGAR" && req.user.karigarId) {
      vchWhere.karigarId = req.user.karigarId;
      jobWhere.OR = [{ karigarId: req.user.karigarId }, { currentKarigarId: req.user.karigarId }];
      mlWhere.karigarId = req.user.karigarId;
    } else if (party && party !== "ALL") {
      vchWhere.karigarName = String(party);
      jobWhere.OR = [
        { karigarName: String(party) },
        { karigar2Name: String(party) },
        { karigar3Name: String(party) },
      ];
      mlWhere.karigarName = String(party);
    }

    if (type && type !== "ALL") {
      if (type === "I") vchWhere.voucherType = "ISSUE";
      if (type === "R") vchWhere.voucherType = "RECEIVE";
    }
    if (fromDate || toDate) {
      vchWhere.date = {};
      jobWhere.issueDate = {};
      mlWhere.createdAt = {};
      if (fromDate) {
        const fd = parseSafeDate(String(fromDate)).date;
        vchWhere.date.gte = fd;
        jobWhere.issueDate.gte = fd;
        mlWhere.createdAt.gte = fd;
      }
      if (toDate) {
        const td = parseSafeDate(String(toDate)).date;
        vchWhere.date.lte = td;
        jobWhere.issueDate.lte = td;
        mlWhere.createdAt.lte = td;
      }
    }

    const [vouchers, jobworks, metalLedgers] = await Promise.all([
      prisma.karigarVoucher.findMany({
        where: vchWhere,
        include: { items: true },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
      prisma.jobwork.findMany({
        where: jobWhere,
        include: { stageChallans: true },
        orderBy: [{ issueDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.karigarMetalLedger.findMany({
        where: mlWhere,
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const registerRows: any[] = [];
    let totalIssuedGross = toDec(0);
    let totalReceivedGross = toDec(0);
    let totalIssuedNet = toDec(0);
    let totalReceivedNet = toDec(0);
    let totalIssuedDiaWt = toDec(0);
    let totalReceivedDiaWt = toDec(0);
    let totalIssuedDiaPcs = 0;
    let totalReceivedDiaPcs = 0;
    let totalIssuedFine = toDec(0);
    let totalReceivedFine = toDec(0);

    vouchers.forEach((vch) => {
      const isIssue = vch.voucherType === "ISSUE";
      const sign = isIssue ? 1 : -1;
      const vDateStr = formatIsoDate(vch.date);

      vch.items.forEach((item) => {
        if (stamp && stamp !== "ALL" && item.stamp !== stamp) return;

        const igw = toDec(item.grossWeight);
        const ilw = toDec(item.lessWeight);
        const inw = toDec(item.netWeight);
        const idw = toDec(item.diamondWeight);
        const pcs = (item.pieces || 0) * sign;

        const liveTunch =
          toDec(item.tunch).gt(0)
            ? toDec(item.tunch)
            : toDec(parsePurityValue(item.stamp || vch.series, item.itemName));

        let absFine = toDec(item.fineGold);
        if (absFine.eq(0) && inw.gt(0)) {
          absFine = calcFineWeight(inw, liveTunch, item.wastage || 0);
        }

        if (isIssue) {
          totalIssuedGross = addDec(totalIssuedGross, igw);
          totalIssuedNet = addDec(totalIssuedNet, inw);
          totalIssuedDiaWt = addDec(totalIssuedDiaWt, idw);
          totalIssuedDiaPcs += item.pieces || 0;
          totalIssuedFine = addDec(totalIssuedFine, absFine);
        } else {
          totalReceivedGross = addDec(totalReceivedGross, igw);
          totalReceivedNet = addDec(totalReceivedNet, inw);
          totalReceivedDiaWt = addDec(totalReceivedDiaWt, idw);
          totalReceivedDiaPcs += item.pieces || 0;
          totalReceivedFine = addDec(totalReceivedFine, absFine);
        }

        registerRows.push({
          date: vDateStr,
          type: isIssue ? "I" : "R",
          refNo: vch.billNo,
          party: vch.karigarName,
          itemName: item.itemName,
          stamp: item.stamp || `${decNum(liveTunch)}%`,
          tagNo: item.tagNo,
          remarks: item.remarks,
          pc: pcs,
          grWt: decNum(igw) * sign,
          less: decNum(ilw) * sign,
          wt: decNum(inw) * sign,
          diaWt: decNum(idw) * sign,
          tunch: decNum(liveTunch),
          wstg: decNum(item.wastage),
          lbr: decNum(item.labour),
          fine: decNum(absFine) * sign,
          total: decNum(item.total),
        });
      });
    });

    jobworks.forEach((job) => {
      const issuedFine = toDec(job.pureGoldIssued).gt(0) ? toDec(job.pureGoldIssued) : toDec(job.fineGoldIssued);
      const issueTouch =
        toDec(job.touchPurity).gt(0)
          ? toDec(job.touchPurity)
          : toDec(job.pureGoldIssued).gt(0) || job.itemName.toLowerCase().includes("fine")
          ? toDec(99.9)
          : toDec(parsePurityValue(job.targetPurity, job.itemName));
      const issueGross = toDec(job.grossWeight).gt(0) ? toDec(job.grossWeight) : issuedFine;

      if (issuedFine.gt(0) && (!type || type === "ALL" || type === "I")) {
        if (!stamp || stamp === "ALL" || String(job.targetPurity).includes(String(stamp))) {
          totalIssuedGross = addDec(totalIssuedGross, issueGross);
          totalIssuedNet = addDec(totalIssuedNet, issueGross);
          totalIssuedFine = addDec(totalIssuedFine, issuedFine);

          registerRows.push({
            date: formatIsoDate(job.issueDate),
            type: "I",
            refNo: job.jobNo,
            party: job.karigarName,
            itemName: job.itemName,
            stamp: job.targetPurity || `${decNum(issueTouch)}%`,
            tagNo: job.sourceLotId || "",
            remarks: job.karigar1Instruction || `Jobwork Issue #${job.jobNo}`,
            pc: job.pieces || 1,
            grWt: decNum(issueGross),
            less: 0,
            wt: decNum(issueGross),
            diaWt: 0,
            tunch: decNum(issueTouch),
            wstg: 0,
            lbr: 0,
            fine: decNum(issuedFine),
            total: 0,
          });
        }
      }

      const lastChallan = job.stageChallans.length > 0 ? job.stageChallans[job.stageChallans.length - 1] : null;
      const retNet = toDec(job.netWeight).gt(0)
        ? toDec(job.netWeight)
        : toDec(lastChallan?.netWeightSent ?? job.stage3MetalAdded ?? job.stage2MetalAdded ?? job.stage1MetalAdded ?? 0);
      const retTouch = toDec(job.touchPurity).gt(0)
        ? toDec(job.touchPurity)
        : toDec(lastChallan?.touchPurity ?? parsePurityValue(job.targetPurity, job.itemName));
      const retFine = toDec(job.fineGoldReturned).gt(0)
        ? toDec(job.fineGoldReturned)
        : retNet.gt(0)
        ? calcFineWeight(retNet, retTouch, 0)
        : toDec(0);

      const activeKarigarName = job.karigar3Name || job.karigar2Name || job.karigarName;

      if (retFine.gt(0) && (!type || type === "ALL" || type === "R")) {
        const gr = toDec(job.grossWeight).gt(0) ? toDec(job.grossWeight) : retNet;
        const less = toDec(job.lessWeight);

        totalReceivedGross = addDec(totalReceivedGross, gr);
        totalReceivedNet = addDec(totalReceivedNet, retNet);
        totalReceivedFine = addDec(totalReceivedFine, retFine);

        registerRows.push({
          date: job.returnDate || formatIsoDate(job.issueDate),
          type: "R",
          refNo: job.jobNo,
          party: activeKarigarName,
          itemName: job.itemName,
          stamp: `${decNum(retTouch)}%`,
          tagNo: job.savedLotId || "",
          remarks:
            job.status === "Completed & Restocked"
              ? "Finished item restocked to vault"
              : `Stage Return (${decNum(retNet)}g @ ${decNum(retTouch)}%)`,
          pc: -(job.pieces || 1),
          grWt: -decNum(gr),
          less: -decNum(less),
          wt: -decNum(retNet),
          diaWt: 0,
          tunch: decNum(retTouch),
          wstg: decNum(job.wastage),
          lbr: decNum(job.labourPercentage),
          fine: -decNum(retFine),
          total: 0,
        });
      }
    });

    const existingRefNos = new Set(registerRows.map((r) => r.refNo));
    metalLedgers.forEach((m) => {
      const isIssue =
        m.direction === "DEBIT" ||
        m.transactionType === "ISSUE_TO_KARIGAR" ||
        m.transactionType === "HANDOVER_TO_KARIGAR";
      if (type && type !== "ALL" && ((type === "I" && !isIssue) || (type === "R" && isIssue))) return;
      if (m.voucherNo && existingRefNos.has(m.voucherNo)) return;

      const liveTunch = toDec(m.tunch).gt(0) ? toDec(m.tunch) : toDec(parsePurityValue(undefined, m.description));
      let rawWt = toDec(m.grossWeight);
      if (rawWt.eq(0) && toDec(m.fineWeight).gt(0) && liveTunch.gt(0)) {
        rawWt = roundMetal(divDec(mulDec(m.fineWeight, 100), liveTunch));
      }
      if (rawWt.eq(0) && !toDec(m.quantity).eq(0)) {
        rawWt = toDec(m.quantity).abs();
      }
      const absWt = rawWt.abs();
      const gr = isIssue ? decNum(absWt) : -decNum(absWt);

      let absFine = toDec(m.fineWeight).abs();
      if (absFine.eq(0) && absWt.gt(0) && liveTunch.gt(0)) {
        absFine = calcFineWeight(absWt, liveTunch, 0);
      }

      if (isIssue) {
        totalIssuedGross = addDec(totalIssuedGross, absWt);
        totalIssuedNet = addDec(totalIssuedNet, absWt);
        totalIssuedFine = addDec(totalIssuedFine, absFine);
      } else {
        totalReceivedGross = addDec(totalReceivedGross, absWt);
        totalReceivedNet = addDec(totalReceivedNet, absWt);
        totalReceivedFine = addDec(totalReceivedFine, absFine);
      }

      registerRows.push({
        date: formatIsoDate(m.createdAt),
        type: isIssue ? "I" : "R",
        refNo: m.voucherNo || m.jobNumber || "ML-001",
        party: m.karigarName,
        itemName: m.description || "Karigar Metal Transaction",
        stamp: `${decNum(liveTunch)}%`,
        tagNo: "",
        remarks: m.description,
        pc: isIssue ? 1 : -1,
        grWt: gr,
        less: 0,
        wt: gr,
        diaWt: 0,
        tunch: decNum(liveTunch),
        wstg: 0,
        lbr: 0,
        fine: isIssue ? decNum(absFine) : -decNum(absFine),
        total: 0,
      });
    });

    const netFineBal = roundMetal(subDec(totalIssuedFine, totalReceivedFine));
    const netFineNum = decNum(netFineBal);

    res.json({
      rows: registerRows,
      summary: {
        grWtGold: decNum(roundMetal(subDec(totalIssuedGross, totalReceivedGross))),
        ntWtGold: decNum(roundMetal(subDec(totalIssuedNet, totalReceivedNet))),
        diaWeight: decNum(roundMetal(subDec(totalIssuedDiaWt, totalReceivedDiaWt))),
        diaPc: totalIssuedDiaPcs - totalReceivedDiaPcs,
        goldFineBalance: netFineNum,
        totalIssuedFine: decNum(roundMetal(totalIssuedFine)),
        totalReceivedFine: decNum(roundMetal(totalReceivedFine)),
        metalAdded: netFineNum < 0 ? Math.abs(netFineNum) : 0,
        metalLeft: netFineNum > 0 ? netFineNum : 0,
      },
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const deleteVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const actor = req.user?.name || "System Admin";

    const vch = isUuid(id)
      ? await prisma.karigarVoucher.findFirst({ where: { id, tenantId }, include: { items: true } })
      : await prisma.karigarVoucher.findFirst({ where: { tenantId, billNo: id }, include: { items: true } });

    if (!vch) {
      res.status(404).json({ error: "Voucher not found" });
      return;
    }

    if (vch.isCancelled) {
      res.status(400).json({ error: "Voucher is already cancelled" });
      return;
    }

    const cancelled = await prisma.$transaction(
      async (tx) => {
        const updatedVch = await tx.karigarVoucher.update({
          where: { id: vch.id },
          data: { isCancelled: true, stageStatus: "CANCELLED" },
          include: { items: true },
        });

        await InventoryService.reverseMovement(
          "KARIGAR_VOUCHER",
          vch.billNo,
          `Karigar Voucher ${vch.billNo} cancelled`,
          tx,
          tenantId
        );

        await tx.stockMovement.updateMany({
          where: { tenantId, referenceType: "KARIGAR_VOUCHER", referenceId: vch.billNo, isCancelled: false },
          data: { isCancelled: true },
        });

        await tx.karigarMetalLedger.updateMany({
          where: { tenantId, OR: [{ voucherId: vch.id }, { voucherNo: vch.billNo }] },
          data: { isCancelled: true },
        });

        const linkedEntries = await tx.ledgerEntry.findMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ voucher: vch.billNo }, { vno: vch.billNo }, { sourceId: vch.id }],
          },
        });

        for (const le of linkedEntries) {
          await tx.ledgerEntry.update({
            where: { id: le.id },
            data: {
              isCancelled: true,
              isReversed: true,
              cancelledAt: new Date(),
              reversedAt: new Date(),
              reversedBy: actor,
              cancelledReason: `Karigar Voucher ${vch.billNo} cancelled`,
            },
          });

          const revNo = await SequenceService.nextVoucherNumber(tenantId, "REV", tx);
          await tx.ledgerEntry.create({
            data: {
              tenantId,
              date: new Date(),
              voucher: revNo,
              vno: revNo,
              partyType: "KARIGAR",
              karigarId: le.karigarId,
              partyId: le.partyId,
              party: le.party,
              account: le.account,
              particulars: `REVERSAL of [${le.voucher}] (Karigar Voucher ${vch.billNo} cancelled)`,
              debit: le.credit,
              credit: le.debit,
              goldDebit: le.goldCredit,
              goldCredit: le.goldDebit,
              voucherType: "Reversal",
              sourceType: "REVERSAL",
              sourceId: le.id,
              reversalOfTransactionId: le.id,
              createdBy: actor,
            },
          });
        }

        await tx.universalLedgerEntry.updateMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ referenceId: vch.id }, { referenceNumber: vch.billNo }],
          },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: `Karigar Voucher ${vch.billNo} cancelled`,
            status: "CANCELLED",
          },
        });

        // Recalculate Karigar balances from active vouchers
        const karigar = await tx.karigar.findUnique({ where: { id: vch.karigarId } });
        if (karigar) {
          const remaining = await tx.karigarVoucher.findMany({
            where: { tenantId, karigarId: karigar.id, isCancelled: false },
          });

          let fineBal = toDec(karigar.openingFineGold);
          let diaBal = toDec(0);
          let diaPcs = 0;
          let gIssued = toDec(0);
          let gReturned = toDec(0);

          for (const rem of remaining) {
            if (rem.voucherType === "ISSUE") {
              fineBal = addDec(fineBal, rem.totalFineGold);
              diaBal = addDec(diaBal, rem.totalDiamondWeight);
              diaPcs += rem.totalDiamondPcs;
              gIssued = addDec(gIssued, rem.totalFineGold);
            } else if (rem.voucherType === "RECEIVE") {
              fineBal = subDec(fineBal, rem.totalFineGold);
              diaBal = maxDec(0, subDec(diaBal, rem.totalDiamondWeight));
              diaPcs = Math.max(0, diaPcs - rem.totalDiamondPcs);
              gReturned = addDec(gReturned, rem.totalFineGold);
            }
          }

          await tx.karigar.update({
            where: { id: karigar.id },
            data: {
              fineGoldKhata: roundMetal(fineBal),
              diamondKhataCarats: roundMetal(diaBal),
              diamondKhataPcs: diaPcs,
              goldIssued: roundMetal(gIssued),
              goldReturned: roundMetal(gReturned),
            },
          });
        }

        return updatedVch;
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({ message: "Voucher cancelled and reversed successfully", deleted: serializeKarigarVoucher(cancelled) });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
