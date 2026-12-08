import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { InventoryService } from "../services/InventoryService";
import { LedgerService } from "../services/LedgerService";
import { SequenceService } from "../services/SequenceService";
import { recalculateSupplierTotals } from "./supplierController";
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
} from "../utils/decimal";
import { serializePurchaseOrder } from "../utils/serializer";

async function findSupplierForPo(tenantId: string, supplierName: string, supplierId?: string | null, tx: DbClient = prisma) {
  if (supplierId && isUuid(supplierId)) {
    const byId = await tx.supplier.findFirst({ where: { id: supplierId, tenantId } });
    if (byId) return byId;
  }
  const cleanSupp = (supplierName || "").trim();
  if (!cleanSupp) return null;
  return tx.supplier.findFirst({
    where: {
      tenantId,
      OR: [
        { name: { equals: cleanSupp, mode: "insensitive" } },
        { firmName: { equals: cleanSupp, mode: "insensitive" } },
        { code: { equals: cleanSupp, mode: "insensitive" } },
      ],
    },
  });
}

export const syncPurchaseOrderStockAndSupplier = async (
  saved: any,
  tenantIdParam?: string,
  parentTx?: DbClient
): Promise<void> => {
  const poNo = saved.no;
  if (!poNo) return;

  const runner = async (tx: DbClient) => {
    const tenantId = await BootstrapService.resolveTenantId(tenantIdParam || saved.tenantId, tx);

    // Reverse/clear prior PURCHASE movements ONLY if re-syncing on edit
    await InventoryService.reverseMovement("PURCHASE", poNo, "PO re-sync", tx, tenantId);
    await tx.stockMovement.updateMany({
      where: { tenantId, referenceType: { in: ["PURCHASE", "CANCEL_PURCHASE"] }, referenceId: poNo, isCancelled: false },
      data: { isCancelled: true },
    });

    const isConfirmed =
      saved.status === "Received" ||
      saved.status === "Confirmed" ||
      saved.status === "Delivered" ||
      saved.status === "Approved";

    const itemsList =
      Array.isArray(saved.items) && saved.items.length > 0
        ? saved.items
        : [
            {
              itemName: saved.itemName || "Inward Bullion Stock",
              stamp: String(saved.purity || "").includes("24K") ? "24K" : "22K",
              grossWeight: saved.weight || 0,
              lessWeight: 0,
              netWeight: saved.weight || 0,
              tunch: String(saved.purity || "").includes("24K") ? 99.9 : 91.6,
              wstg: 0,
              goldFineWeight: saved.fineGoldWeight || saved.weight || 0,
              silverFineWeight: 0,
              qty: saved.pieces || 1,
              rate: saved.rate || 0,
              total: saved.amount || 0,
            },
          ];

    if (isConfirmed && (saved.itemName || itemsList.length > 0)) {
      for (let idx = 0; idx < itemsList.length; idx++) {
        const item = itemsList[idx];
        const itemLotCode = itemsList.length === 1 ? poNo : `${poNo}-${String(idx + 1).padStart(2, "0")}`;
        const gr = roundMetal(item.grossWeight || item.weight || saved.weight || 0);
        const less = roundMetal(item.lessWeight || 0);
        const net = toDec(item.netWeight).gt(0) ? roundMetal(item.netWeight) : maxDec(0, subDec(gr, less));

        const tchNum = Number(item.tunch);
        const tch = roundPurity(
          !isNaN(tchNum) && tchNum > 0
            ? tchNum
            : String(item.stamp || "").includes("24K") || String(item.itemName || "").toLowerCase().includes("fine")
            ? 99.9
            : String(item.stamp || "").includes("18K")
            ? 75.0
            : 91.6
        );
        const wstg = roundPurity(item.wstg || 0);
        const fineG =
          item.goldFineWeight !== undefined && item.goldFineWeight !== null && toDec(item.goldFineWeight).gt(0)
            ? roundMetal(item.goldFineWeight)
            : calcFineWeight(net, tch, wstg);
        const fineS = roundMetal(item.silverFineWeight || 0);
        const pcs = Number(item.qty || item.pieces) || 1;
        const rate = roundCash(item.rate || saved.rate || 0);
        const lbrRate = roundCash(item.labourRate || 0);
        const lbrOn = String(item.on || "Wt");

        let stampVal = String(
          item.stamp || (decNum(tch) >= 99 ? "24K" : decNum(tch) >= 91 ? "22K" : decNum(tch) >= 75 ? "18K" : "14K")
        );
        if (stampVal.includes("24K") || stampVal.includes("99")) stampVal = "24K";
        else if (stampVal.includes("22K") || stampVal.includes("91")) stampVal = "22K";
        else if (stampVal.includes("18K") || stampVal.includes("75")) stampVal = "18K";
        else if (stampVal.includes("14K") || stampVal.includes("58")) stampVal = "14K";
        else if (stampVal.includes("925")) stampVal = "925";

        const categoryVal =
          String(item.itemName || "").toLowerCase().includes("fine") ||
          String(item.itemName || "").toLowerCase().includes("bullion") ||
          stampVal === "24K"
            ? "Bullion"
            : "Gold Jewellery";

        const itemTotalCost =
          item.total !== undefined && item.total !== null && toDec(item.total).gt(0)
            ? roundCash(item.total)
            : roundCash(toDec(saved.amount).gt(0) ? saved.amount : mulDec(rate, net));

        let lot = await tx.inventoryLot.findFirst({
          where: {
            tenantId,
            OR: [{ lot: itemLotCode }, { lot: poNo }],
          },
        });

        const suppDoc = await findSupplierForPo(tenantId, saved.supplier, saved.supplierId, tx);

        if (!lot) {
          lot = await tx.inventoryLot.create({
            data: {
              tenantId,
              lot: itemLotCode,
              sku: itemLotCode,
              barcode: itemLotCode,
              itemName: String(item.itemName || saved.itemName || "Inward Bullion Stock"),
              category: categoryVal,
              metal: String(item.unit || "").includes("Silver") ? "Silver" : "Gold",
              purity: stampVal,
              stamp: stampVal,
              tunch: tch,
              wstg,
              grossWeight: toDec(0),
              weight: toDec(0),
              currentGrossWeight: toDec(0),
              currentNetWeight: toDec(0),
              lessWeight: less,
              goldFineWeight: fineG,
              silverFineWeight: fineS,
              pieces: 0,
              openingQuantity: 0,
              openingGrossWeight: toDec(0),
              openingNetWeight: toDec(0),
              supplier: saved.supplier || "",
              supplierId: suppDoc ? suppDoc.id : null,
              ratePerGram: rate,
              labourRate: lbrRate,
              labourOn: lbrOn,
              currentStockValue: itemTotalCost,
              openingValue: toDec(0),
              status: "In Stock",
              warehouse: String(saved.warehouse || item.warehouse || "HQ Vault"),
              locationId: "MAIN_VAULT",
              remark: `Purchase Voucher #${poNo}`,
            },
          });
        } else {
          lot = await tx.inventoryLot.update({
            where: { id: lot.id },
            data: {
              itemName: String(item.itemName || lot.itemName),
              category: categoryVal,
              stamp: stampVal,
              purity: stampVal,
              tunch: tch,
              wstg,
              lessWeight: less,
              goldFineWeight: fineG,
              silverFineWeight: fineS,
              ratePerGram: rate,
              labourRate: lbrRate,
              labourOn: lbrOn,
              supplier: saved.supplier || lot.supplier,
              supplierId: suppDoc ? suppDoc.id : lot.supplierId,
              currentStockValue: itemTotalCost,
            },
          });
        }

        if (item.id && isUuid(item.id)) {
          await tx.purchaseOrderItem.update({
            where: { id: item.id },
            data: { lotId: lot.id },
          });
        }

        await InventoryService.recordMovement(
          {
            tenantId,
            productId: lot.id,
            movementType: "PURCHASE",
            referenceType: "PURCHASE",
            referenceId: poNo,
            quantity: pcs,
            grossWeight: decNum(gr),
            netWeight: decNum(net),
            tunch: decNum(tch),
            goldFineWeight: decNum(fineG),
            rate: decNum(rate),
            totalValue: decNum(itemTotalCost),
            locationId: lot.locationId || "MAIN_VAULT",
            locationName: lot.warehouse || "HQ Vault",
            remarks: `${saved.series || "Purchase"} Voucher ${poNo} confirmed from ${saved.supplier || "Supplier"}`,
          },
          tx
        );

        await InventoryService.recalculateInventory(lot.id, tenantId, tx);
      }
    }

    if (saved.supplier) {
      const suppDoc = await findSupplierForPo(tenantId, saved.supplier, saved.supplierId, tx);
      if (suppDoc) {
        await recalculateSupplierTotals(suppDoc.name, suppDoc.id, tenantId, tx);
      }
    }
  };

  if (parentTx) return runner(parentTx);
  return prisma.$transaction(async (tx) => runner(tx), { timeout: 20000, maxWait: 5000 });
};

export const syncPurchaseOrderLedger = async (
  saved: any,
  tenantIdParam?: string,
  parentTx?: DbClient
): Promise<void> => {
  const poNo = saved.no;
  if (!poNo || !saved.supplier) return;

  const runner = async (tx: DbClient) => {
    const tenantId = await BootstrapService.resolveTenantId(tenantIdParam || saved.tenantId, tx);
    const suppDoc = await findSupplierForPo(tenantId, saved.supplier, saved.supplierId, tx);
    const { date: txDate } = parseSafeDate(saved.date);

    const paidCash = roundCash(saved.paidAmount ?? 0);
    const billAmt = roundCash(saved.amount ?? 0);
    const fineGold = toDec(saved.fineGoldWeight).gt(0) ? roundMetal(saved.fineGoldWeight) : roundMetal(saved.weight ?? 0);
    const payMode = String(saved.paymentMode || "CASH");

    // Soft-cancel prior ledger entries for this PO when editing
    await tx.ledgerEntry.updateMany({
      where: {
        tenantId,
        isCancelled: false,
        OR: [
          { linkedPurchaseOrderId: saved.id },
          { sourceId: saved.id },
          { voucher: poNo },
          { voucher: `PAY-${poNo}` },
          { referenceNo: poNo },
        ],
      },
      data: {
        isCancelled: true,
        cancelledAt: new Date(),
        cancelledReason: `Superseded by PO #${poNo} update`,
      },
    });

    await tx.universalLedgerEntry.updateMany({
      where: {
        tenantId,
        isCancelled: false,
        OR: [
          { referenceId: saved.id },
          { referenceNumber: poNo },
          { referenceNumber: `PAY-${poNo}` },
        ],
      },
      data: {
        isCancelled: true,
        cancelledAt: new Date(),
        cancelledReason: `Superseded by PO #${poNo} update`,
        status: "CANCELLED",
      },
    });

    // Purchase Credit entry for Supplier
    await tx.ledgerEntry.create({
      data: {
        tenantId,
        date: txDate,
        voucher: poNo,
        vno: saved.billNo || poNo,
        partyType: "SUPPLIER",
        supplierId: suppDoc ? suppDoc.id : null,
        partyId: suppDoc ? suppDoc.id : "",
        party: suppDoc ? suppDoc.name : saved.supplier,
        account: "Purchase Account",
        particulars: `Inward Purchase Bill #${saved.billNo || poNo} — ${saved.itemName || "Inward Jewellery Stock"}`,
        debit: toDec(0),
        credit: billAmt,
        balance: billAmt,
        balanceType: "Dena Hai",
        voucherType: "Purchase",
        paymentMode: "Other",
        metalType: saved.metal || "Gold",
        grossWeight: roundMetal(saved.weight || 0),
        fineWeight: fineGold,
        goldDebit: toDec(0),
        goldCredit: fineGold,
        goldBalance: fineGold,
        goldBalanceType: "Gold Dena",
        sourceType: "PURCHASE",
        sourceId: saved.id,
        linkedPurchaseOrderId: saved.id,
        notes: `Purchase Order #${poNo} from ${saved.supplier}`,
        createdBy: saved.createdBy || "System Admin",
      },
    });

    if (paidCash.gt(0)) {
      const settledFineGold = billAmt.gt(0) ? roundMetal(divDec(mulDec(paidCash, fineGold), billAmt)) : toDec(0);
      await tx.ledgerEntry.create({
        data: {
          tenantId,
          date: txDate,
          voucher: `PAY-${poNo}`,
          vno: poNo,
          partyType: "SUPPLIER",
          supplierId: suppDoc ? suppDoc.id : null,
          partyId: suppDoc ? suppDoc.id : "",
          party: suppDoc ? suppDoc.name : saved.supplier,
          account: `${payMode} Account`,
          particulars: `Payment settlement (${payMode}) for Purchase Bill #${saved.billNo || poNo}`,
          debit: paidCash,
          credit: toDec(0),
          balance: maxDec(0, subDec(billAmt, paidCash)),
          balanceType: paidCash.gte(billAmt) ? "Settled" : "Dena Hai",
          voucherType: "Payment",
          paymentMode: payMode === "BANK" ? "Bank" : payMode === "ONLINE" ? "UPI" : "Cash",
          metalType: "Cash",
          goldDebit: settledFineGold,
          goldCredit: toDec(0),
          goldBalance: maxDec(0, subDec(fineGold, settledFineGold)),
          goldBalanceType: paidCash.gte(billAmt) ? "Gold Settled" : "Gold Dena",
          sourceType: "PAYMENT_SETTLEMENT",
          sourceId: saved.id,
          linkedPurchaseOrderId: saved.id,
          notes: `Paid ₹${decNum(paidCash)} via ${payMode} for Purchase #${poNo}`,
          createdBy: saved.createdBy || "System Admin",
        },
      });
    }

    await LedgerService.recordTransaction(
      {
        tenantId,
        module: "SUPPLIER",
        subModule: "PURCHASE_ORDER",
        transactionType: "PURCHASE",
        transactionDate: txDate,
        referenceType: "PURCHASE_ORDER",
        referenceId: saved.id,
        referenceNumber: poNo,
        partyType: "Supplier",
        partyId: suppDoc ? suppDoc.id : saved.supplier,
        partyName: saved.supplier || "Supplier",
        totalAmount: decNum(billAmt),
        creditAmount: decNum(billAmt),
        debitAmount: 0,
        fineWeight: decNum(fineGold),
        inFineWeight: decNum(fineGold),
        performedBy: saved.createdBy || "System Admin",
        notes: `Purchase Order #${poNo} created for ${saved.supplier}`,
        remarks: `Total: ₹${decNum(billAmt)}, Metal Weight: ${decNum(saved.weight)}g`,
      },
      tx
    );

    if (paidCash.gt(0)) {
      const settledFineGold = billAmt.gt(0) ? roundMetal(divDec(mulDec(paidCash, fineGold), billAmt)) : toDec(0);
      await LedgerService.recordTransaction(
        {
          tenantId,
          module: "SUPPLIER",
          subModule: "PURCHASE_PAYMENT",
          transactionType: "PAYMENT",
          transactionDate: txDate,
          referenceType: "PURCHASE_ORDER",
          referenceId: saved.id,
          referenceNumber: `PAY-${poNo}`,
          partyType: "Supplier",
          partyId: suppDoc ? suppDoc.id : saved.supplier,
          partyName: saved.supplier || "Supplier",
          totalAmount: decNum(paidCash),
          creditAmount: 0,
          debitAmount: decNum(paidCash),
          fineWeight: decNum(settledFineGold),
          outFineWeight: decNum(settledFineGold),
          performedBy: saved.createdBy || "System Admin",
          notes: `Payment settlement (${payMode}) for Purchase #${poNo}`,
          remarks: `Paid ₹${decNum(paidCash)} via ${payMode}`,
        },
        tx
      );
    }

    if (suppDoc) {
      await recalculateSupplierTotals(suppDoc.name, suppDoc.id, tenantId, tx);
    }
  };

  if (parentTx) return runner(parentTx);
  return prisma.$transaction(async (tx) => runner(tx), { timeout: 20000, maxWait: 5000 });
};

export const getPurchaseOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const includeCancelled = req.query.includeCancelled === "true";

    const orders = await prisma.purchaseOrder.findMany({
      where: {
        tenantId,
        ...(includeCancelled ? {} : { isCancelled: false }),
      },
      include: {
        items: { orderBy: { lineOrder: "asc" } },
        metalSettlements: true,
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(orders.map(serializePurchaseOrder));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createPurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const payload = { ...req.body };

    const created = await prisma.$transaction(
      async (tx) => {
        let poNo = String(payload.no || "").trim();
        if (!poNo) {
          poNo = await SequenceService.nextDocumentCode(tenantId, "PUR", 3, "-", tx);
        }

        const suppDoc = await findSupplierForPo(tenantId, payload.supplier, payload.supplierId, tx);
        const { date } = parseSafeDate(payload.date);

        const rawItems = Array.isArray(payload.items) ? payload.items : [];
        let calcAmt = toDec(0);
        let calcQty = 0;
        let calcGross = toDec(0);
        let calcGoldFine = toDec(0);

        const itemsCreateData = rawItems.map((item: any, idx: number) => {
          const tDec = roundCash(item.total ?? 0);
          const q = Number(item.qty || item.pieces || 1);
          const gw = roundMetal(item.grossWeight || item.weight || 0);
          const lw = roundMetal(item.lessWeight || 0);
          const nw = toDec(item.netWeight).gt(0) ? roundMetal(item.netWeight) : maxDec(0, subDec(gw, lw));
          const tch = roundPurity(item.tunch ?? 91.6);
          const wstg = roundPurity(item.wstg ?? 0);
          const gf =
            item.goldFineWeight !== undefined ? roundMetal(item.goldFineWeight) : calcFineWeight(nw, tch, wstg);
          const sf = roundMetal(item.silverFineWeight || 0);

          calcAmt = addDec(calcAmt, tDec);
          calcQty += q;
          calcGross = addDec(calcGross, gw);
          calcGoldFine = addDec(calcGoldFine, gf);

          return {
            lineOrder: idx,
            itemName: String(item.itemName || "Inward Bullion Stock"),
            stamp: String(item.stamp || "22K"),
            remarks: String(item.remarks || ""),
            qty: q,
            unit: String(item.unit || "Gm"),
            grossWeight: gw,
            lessWeight: lw,
            netWeight: nw,
            tunch: tch,
            wstg,
            goldFineWeight: gf,
            silverFineWeight: sf,
            rate: roundCash(item.rate || 0),
            labourRate: roundCash(item.labourRate || 0),
            on: String(item.on || "Wt"),
            otherCharges: roundCash(item.otherCharges || 0),
            discountPercent: roundPurity(item.discountPercent || 0),
            discountAmount: roundCash(item.discountAmount || 0),
            total: tDec,
          };
        });

        const finalAmount =
          payload.amount !== undefined && payload.amount !== null ? roundCash(payload.amount) : roundCash(calcAmt);
        const finalPieces = payload.pieces ? Number(payload.pieces) : rawItems.length > 0 ? calcQty : 1;
        const finalWeight =
          payload.weight !== undefined && payload.weight !== null ? roundMetal(payload.weight) : roundMetal(calcGross);
        const finalFineGold =
          payload.fineGoldWeight !== undefined && payload.fineGoldWeight !== null
            ? roundMetal(payload.fineGoldWeight)
            : rawItems.length > 0 && calcGoldFine.gt(0)
            ? roundMetal(calcGoldFine)
            : finalWeight;

        const paidCash = roundCash(payload.paidAmount ?? payload.paymentDetails?.paidAmount ?? 0);
        const pendingAmt = maxDec(0, roundCash(subDec(finalAmount, paidCash)));
        const payMode = String(payload.paymentMode || payload.paymentDetails?.paymentMode || "CASH");
        const paymentStatus =
          paidCash.gte(finalAmount) && finalAmount.gt(0) ? "PAID" : paidCash.gt(0) ? "PARTIAL" : "UNPAID";

        const metalSettlementsData: any[] = [];
        for (const mp of Array.isArray(payload.metalPaidDetails) ? payload.metalPaidDetails : []) {
          metalSettlementsData.push({
            settlementCategory: "METAL_PAID",
            metalType: String(mp.metalType || "GOLD"),
            grossWeight: roundMetal(mp.grossWeight || 0),
            tunch: roundPurity(mp.tunch || 100),
            fineWeight: roundMetal(mp.fineWeight || 0),
            rate: roundCash(mp.rate || 0),
            amount: roundCash(mp.amount || 0),
            pieces: Number(mp.pieces || 0),
            narration: String(mp.narration || ""),
          });
        }
        for (const gb of Array.isArray(payload.goldBhavDetails) ? payload.goldBhavDetails : []) {
          metalSettlementsData.push({
            settlementCategory: "GOLD_BHAV",
            bhavType: String(gb.type || "Purchase"),
            metalType: "GOLD",
            grossWeight: roundMetal(gb.weight || 0),
            tunch: roundPurity(gb.tunch || 100),
            fineWeight: roundMetal(gb.weight || 0),
            rate: roundCash(gb.rate || 0),
            amount: roundCash(gb.value || 0),
            narration: String(gb.narration || ""),
          });
        }

        const saved = await tx.purchaseOrder.create({
          data: {
            tenantId,
            no: poNo,
            series: String(payload.series || "PURCHASE M"),
            date,
            billNo: String(payload.billNo || ""),
            supplierId: suppDoc ? suppDoc.id : null,
            supplier: String(payload.supplier || suppDoc?.name || ""),
            partyDetails: payload.partyDetails || undefined,
            narration: String(payload.narration || ""),
            isFinalVoucher: payload.isFinalVoucher !== undefined ? Boolean(payload.isFinalVoucher) : true,
            itemName:
              String(payload.itemName || "") ||
              rawItems.map((i: any) => i.itemName).filter(Boolean).join(", ") ||
              "Inward Bullion Stock",
            metal: String(payload.metal || "Gold"),
            purity: String(payload.purity || "916 (22K)"),
            weight: finalWeight,
            fineGoldWeight: finalFineGold,
            issuedWeight: roundMetal(payload.issuedWeight || 0),
            remainingWeight:
              payload.remainingWeight !== undefined ? roundMetal(payload.remainingWeight) : finalFineGold,
            pieces: finalPieces,
            rate: roundCash(payload.rate || 0),
            amount: finalAmount,
            sundryCharges: payload.sundryCharges || undefined,
            taxDetails: payload.taxDetails || undefined,
            previousBalance: roundCash(payload.previousBalance || 0),
            closingBalance: roundCash(payload.closingBalance || 0),
            paidAmount: paidCash,
            pendingAmount: pendingAmt,
            paymentStatus,
            paymentMode: payMode,
            paymentAccount: String(payload.paymentAccount || payload.paymentDetails?.paymentAccount || payMode),
            paymentRemarks: String(
              payload.paymentRemarks ||
                payload.paymentDetails?.paymentRemarks ||
                (paidCash.gte(finalAmount) ? "Full Payment Settlement" : paidCash.gt(0) ? "Partial Payment" : "Unpaid / Pending")
            ),
            stage: String(payload.stage || "Bullion Inward"),
            status: String(payload.status || "Approved"),
            createdBy: String(payload.createdBy || req.user?.name || "System Admin"),
            items: { create: itemsCreateData },
            metalSettlements: { create: metalSettlementsData },
          },
          include: {
            items: { orderBy: { lineOrder: "asc" } },
            metalSettlements: true,
          },
        });

        await syncPurchaseOrderStockAndSupplier(saved, tenantId, tx);
        await syncPurchaseOrderLedger(saved, tenantId, tx);

        await LedgerService.logAudit(
          {
            tenantId,
            user: req.user?.name || "System Admin",
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "CREATE",
            module: "PURCHASE",
            recordId: saved.no,
            recordTitle: `Purchase Order ${saved.no}`,
            newValue: serializePurchaseOrder(saved),
            notes: `Created Purchase Order ${saved.no} from ${saved.supplier}`,
          },
          tx
        );

        return tx.purchaseOrder.findUnique({
          where: { id: saved.id },
          include: { items: { orderBy: { lineOrder: "asc" } }, metalSettlements: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializePurchaseOrder(created));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updatePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const payload = { ...req.body };

    const existing = isUuid(id)
      ? await prisma.purchaseOrder.findFirst({ where: { id, tenantId }, include: { items: true } })
      : await prisma.purchaseOrder.findFirst({ where: { tenantId, no: id }, include: { items: true } });

    if (!existing) {
      res.status(404).json({ error: "Purchase Order not found" });
      return;
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        const suppDoc = await findSupplierForPo(
          tenantId,
          payload.supplier || existing.supplier,
          payload.supplierId || existing.supplierId,
          tx
        );

        let calcAmt = toDec(0);
        let calcQty = 0;
        let calcGross = toDec(0);
        let calcGoldFine = toDec(0);
        let itemsCreateData: any[] = [];

        if (Array.isArray(payload.items)) {
          await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: existing.id } });
          itemsCreateData = payload.items.map((item: any, idx: number) => {
            const tDec = roundCash(item.total ?? 0);
            const q = Number(item.qty || item.pieces || 1);
            const gw = roundMetal(item.grossWeight || item.weight || 0);
            const lw = roundMetal(item.lessWeight || 0);
            const nw = toDec(item.netWeight).gt(0) ? roundMetal(item.netWeight) : maxDec(0, subDec(gw, lw));
            const tch = roundPurity(item.tunch ?? 91.6);
            const wstg = roundPurity(item.wstg ?? 0);
            const gf =
              item.goldFineWeight !== undefined ? roundMetal(item.goldFineWeight) : calcFineWeight(nw, tch, wstg);
            const sf = roundMetal(item.silverFineWeight || 0);

            calcAmt = addDec(calcAmt, tDec);
            calcQty += q;
            calcGross = addDec(calcGross, gw);
            calcGoldFine = addDec(calcGoldFine, gf);

            return {
              lineOrder: idx,
              itemName: String(item.itemName || "Inward Bullion Stock"),
              stamp: String(item.stamp || "22K"),
              remarks: String(item.remarks || ""),
              qty: q,
              unit: String(item.unit || "Gm"),
              grossWeight: gw,
              lessWeight: lw,
              netWeight: nw,
              tunch: tch,
              wstg,
              goldFineWeight: gf,
              silverFineWeight: sf,
              rate: roundCash(item.rate || 0),
              labourRate: roundCash(item.labourRate || 0),
              on: String(item.on || "Wt"),
              otherCharges: roundCash(item.otherCharges || 0),
              discountPercent: roundPurity(item.discountPercent || 0),
              discountAmount: roundCash(item.discountAmount || 0),
              total: tDec,
            };
          });
        }

        const finalAmount =
          payload.amount !== undefined && payload.amount !== null
            ? roundCash(payload.amount)
            : Array.isArray(payload.items)
            ? roundCash(calcAmt)
            : existing.amount;
        const paidCash =
          payload.paidAmount !== undefined || payload.paymentDetails?.paidAmount !== undefined
            ? roundCash(payload.paidAmount ?? payload.paymentDetails?.paidAmount ?? 0)
            : existing.paidAmount;
        const pendingAmt = maxDec(0, roundCash(subDec(finalAmount, paidCash)));
        const payMode = String(payload.paymentMode || payload.paymentDetails?.paymentMode || existing.paymentMode || "CASH");
        const paymentStatus =
          paidCash.gte(finalAmount) && finalAmount.gt(0) ? "PAID" : paidCash.gt(0) ? "PARTIAL" : "UNPAID";

        const saved = await tx.purchaseOrder.update({
          where: { id: existing.id },
          data: {
            series: payload.series !== undefined ? String(payload.series) : existing.series,
            date: payload.date ? parseSafeDate(payload.date).date : existing.date,
            billNo: payload.billNo !== undefined ? String(payload.billNo) : existing.billNo,
            supplierId: suppDoc ? suppDoc.id : existing.supplierId,
            supplier: payload.supplier !== undefined ? String(payload.supplier) : existing.supplier,
            narration: payload.narration !== undefined ? String(payload.narration) : existing.narration,
            itemName:
              payload.itemName !== undefined
                ? String(payload.itemName)
                : Array.isArray(payload.items) && payload.items.length > 0
                ? payload.items.map((i: any) => i.itemName).filter(Boolean).join(", ")
                : existing.itemName,
            metal: payload.metal !== undefined ? String(payload.metal) : existing.metal,
            purity: payload.purity !== undefined ? String(payload.purity) : existing.purity,
            weight:
              payload.weight !== undefined
                ? roundMetal(payload.weight)
                : Array.isArray(payload.items)
                ? roundMetal(calcGross)
                : existing.weight,
            fineGoldWeight:
              payload.fineGoldWeight !== undefined
                ? roundMetal(payload.fineGoldWeight)
                : Array.isArray(payload.items)
                ? roundMetal(calcGoldFine)
                : existing.fineGoldWeight,
            pieces:
              payload.pieces !== undefined
                ? Number(payload.pieces)
                : Array.isArray(payload.items)
                ? calcQty
                : existing.pieces,
            rate: payload.rate !== undefined ? roundCash(payload.rate) : existing.rate,
            amount: finalAmount,
            paidAmount: paidCash,
            pendingAmount: pendingAmt,
            paymentStatus,
            paymentMode: payMode,
            stage: payload.stage !== undefined ? String(payload.stage) : existing.stage,
            status: payload.status !== undefined ? String(payload.status) : existing.status,
            ...(itemsCreateData.length > 0 ? { items: { create: itemsCreateData } } : {}),
          },
          include: {
            items: { orderBy: { lineOrder: "asc" } },
            metalSettlements: true,
          },
        });

        await syncPurchaseOrderStockAndSupplier(saved, tenantId, tx);
        await syncPurchaseOrderLedger(saved, tenantId, tx);

        return tx.purchaseOrder.findUnique({
          where: { id: saved.id },
          include: { items: { orderBy: { lineOrder: "asc" } }, metalSettlements: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json(serializePurchaseOrder(updated));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const deletePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const actor = req.user?.name || "System Admin";

    const po = isUuid(id)
      ? await prisma.purchaseOrder.findFirst({ where: { id, tenantId }, include: { items: true } })
      : await prisma.purchaseOrder.findFirst({ where: { tenantId, no: id }, include: { items: true } });

    if (!po) {
      res.status(404).json({ error: "Purchase Order not found" });
      return;
    }

    if (po.isCancelled) {
      res.status(400).json({ error: "Purchase Order is already cancelled" });
      return;
    }

    const cancelled = await prisma.$transaction(
      async (tx) => {
        const updatedPo = await tx.purchaseOrder.update({
          where: { id: po.id },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: String(req.body?.reason || "Cancelled by user"),
            status: "CANCELLED",
          },
          include: { items: true, metalSettlements: true },
        });

        // Reverse stock inward movement
        await InventoryService.reverseMovement("PURCHASE", po.no, `PO #${po.no} cancelled`, tx, tenantId);

        await tx.stockMovement.updateMany({
          where: { tenantId, referenceType: "PURCHASE", referenceId: po.no, isCancelled: false },
          data: { isCancelled: true },
        });

        // Soft-cancel linked PO ledger entries + generate Reversal rows
        const linkedEntries = await tx.ledgerEntry.findMany({
          where: {
            tenantId,
            isCancelled: false,
            isReversed: false,
            reversalOfTransactionId: null,
            OR: [
              { linkedPurchaseOrderId: po.id },
              { sourceId: po.id },
              { voucher: po.no },
              { voucher: `PAY-${po.no}` },
              { referenceNo: po.no },
            ],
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
              cancelledReason: `PO #${po.no} cancelled`,
            },
          });

          const revNo = await SequenceService.nextVoucherNumber(tenantId, "REV", tx);
          await tx.ledgerEntry.create({
            data: {
              tenantId,
              date: new Date(),
              voucher: revNo,
              vno: revNo,
              partyType: le.partyType,
              supplierId: le.supplierId,
              partyId: le.partyId,
              party: le.party,
              account: le.account,
              particulars: `REVERSAL of [${le.voucher}] (PO #${po.no} cancelled)`,
              debit: le.credit,
              credit: le.debit,
              goldDebit: le.goldCredit,
              goldCredit: le.goldDebit,
              silverDebit: le.silverCredit,
              silverCredit: le.silverDebit,
              metalType: le.metalType,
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
            OR: [{ referenceId: po.id }, { referenceNumber: po.no }, { referenceNumber: `PAY-${po.no}` }],
          },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: `PO #${po.no} cancelled`,
            status: "CANCELLED",
          },
        });

        const suppDoc = await findSupplierForPo(tenantId, po.supplier, po.supplierId, tx);
        if (suppDoc || po.supplier) {
          await recalculateSupplierTotals(suppDoc?.name || po.supplier, suppDoc?.id, tenantId, tx);
        }

        await LedgerService.logAudit(
          {
            tenantId,
            user: actor,
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "CANCEL",
            module: "PURCHASE",
            recordId: po.no,
            recordTitle: `Purchase Order ${po.no}`,
            oldValue: serializePurchaseOrder(po),
            newValue: serializePurchaseOrder(updatedPo),
            notes: `Cancelled Purchase Order ${po.no} and reversed inventory & supplier ledger`,
          },
          tx
        );

        return updatedPo;
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({
      message: "Purchase Order cancelled, stock reversed, and supplier balances updated",
      deleted: serializePurchaseOrder(cancelled),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
