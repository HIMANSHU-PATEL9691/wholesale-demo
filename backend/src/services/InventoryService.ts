import { prisma, DbClient } from "../config/prisma";
import { BootstrapService } from "./BootstrapService";
import { LedgerService } from "./LedgerService";
import { SequenceService } from "./SequenceService";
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
  maxDec,
  calcFineWeight,
} from "../utils/decimal";
import { serializeStockMovement, serializeStockAdjustment, serializeStockTransfer } from "../utils/serializer";
import { parsePurityValue } from "../utils/purityUtils";

export type MovementType =
  | "OPENING"
  | "PURCHASE"
  | "PURCHASE_RETURN"
  | "SALE"
  | "SALE_RETURN"
  | "STOCK_IN"
  | "STOCK_OUT"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"
  | "DAMAGE"
  | "LOST"
  | "FOUND"
  | "CONSUMPTION"
  | "PRODUCTION_IN"
  | "PRODUCTION_OUT"
  | "KARIGAR_ISSUE"
  | "KARIGAR_RESTOCK";

export interface StockChangeParams {
  tenantId?: string;
  productId: string;
  movementType: MovementType;
  referenceType?: string;
  referenceId?: string;
  date?: Date;
  quantity: number;
  grossWeight?: number;
  netWeight?: number;
  stoneWeight?: number;
  tunch?: number;
  goldFineWeight?: number;
  rate?: number;
  unitCost?: number;
  totalValue?: number;
  locationId?: string;
  locationName?: string;
  batchId?: string;
  userId?: string;
  userName?: string;
  remarks?: string;
  allowNegativeStock?: boolean;
}

const INBOUND_TYPES = new Set<string>([
  "OPENING",
  "PURCHASE",
  "SALE_RETURN",
  "STOCK_IN",
  "ADJUSTMENT_IN",
  "TRANSFER_IN",
  "FOUND",
  "PRODUCTION_IN",
  "KARIGAR_RESTOCK",
]);

const OUTBOUND_TYPES = new Set<string>([
  "SALE",
  "PURCHASE_RETURN",
  "STOCK_OUT",
  "ADJUSTMENT_OUT",
  "TRANSFER_OUT",
  "DAMAGE",
  "LOST",
  "CONSUMPTION",
  "PRODUCTION_OUT",
  "KARIGAR_ISSUE",
]);

export class InventoryService {
  private static async findLotForUpdate(tenantId: string, productId: string, tx: DbClient) {
    const clean = String(productId || "").trim();
    if (!clean) return null;

    let lot = null;
    if (isUuid(clean)) {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM inventory_lots WHERE id = ${clean}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE
      `;
      if (rows[0]) {
        lot = await tx.inventoryLot.findUnique({ where: { id: rows[0].id } });
      }
    }
    if (!lot) {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM inventory_lots
        WHERE tenant_id = ${tenantId}::uuid
          AND (lot = ${clean} OR sku = ${clean} OR barcode = ${clean})
        LIMIT 1
        FOR UPDATE
      `;
      if (rows[0]) {
        lot = await tx.inventoryLot.findUnique({ where: { id: rows[0].id } });
      }
    }
    return lot;
  }

  public static async recordMovement(params: StockChangeParams, parentTx?: DbClient) {
    const runner = async (tx: DbClient) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const qty = Math.max(0, Math.round(Number(params.quantity || 0)));
      const grossWt = maxDec(0, roundMetal(params.grossWeight || 0));
      const netWt = maxDec(0, roundMetal(params.netWeight || 0));
      const stoneWt = maxDec(0, roundMetal(params.stoneWeight || 0));
      const date = params.date || new Date();

      const item = await this.findLotForUpdate(tenantId, params.productId, tx);
      if (!item) {
        throw new Error(`Inventory item '${params.productId}' not found.`);
      }

      const isInbound = INBOUND_TYPES.has(params.movementType);
      const isOutbound = OUTBOUND_TYPES.has(params.movementType);

      const quantityIn = isInbound ? qty : 0;
      const quantityOut = isOutbound ? qty : 0;
      const grossWeightIn = isInbound ? grossWt : toDec(0);
      const grossWeightOut = isOutbound ? grossWt : toDec(0);
      const netWeightIn = isInbound ? netWt : toDec(0);
      const netWeightOut = isOutbound ? netWt : toDec(0);
      const stoneWeightIn = isInbound ? stoneWt : toDec(0);
      const stoneWeightOut = isOutbound ? stoneWt : toDec(0);

      const curNet = toDec(item.currentNetWeight);
      const curGross = toDec(item.currentGrossWeight);

      if (isOutbound && !params.allowNegativeStock) {
        const currentAvailablePcs = item.pieces || 0;
        if (netWt.gt(0) && curNet.gt(0) && netWt.gt(curNet)) {
          throw new Error(
            `Insufficient stock weight available for '${item.itemName || item.lot}'. Available: ${decNum(curNet)}g, Requested: ${decNum(netWt)}g.`
          );
        } else if (netWt.isZero() && qty > currentAvailablePcs && currentAvailablePcs > 0) {
          throw new Error(
            `Insufficient stock available for '${item.itemName || item.lot}'. Requested: ${qty}, Available: ${currentAvailablePcs}.`
          );
        }
      }

      const unitCost = roundCash(params.unitCost || item.ratePerGram || 0);
      const totalVal = roundCash(
        params.totalValue !== undefined && params.totalValue !== null
          ? params.totalValue
          : unitCost.gt(0)
          ? mulDec(unitCost, netWt.gt(0) ? netWt : qty)
          : 0
      );

      const seq = await SequenceService.nextSequence(tenantId, "MV", "", tx);
      const movementId = `MV-${Date.now()}-${seq}`;

      const resolvedTunch = roundPurity(
        params.tunch !== undefined && params.tunch !== null
          ? params.tunch
          : decNum(item.tunch) > 0
          ? item.tunch
          : parsePurityValue(item.purity, item.itemName)
      );

      const resolvedFine = roundMetal(
        params.goldFineWeight !== undefined && params.goldFineWeight !== null
          ? params.goldFineWeight
          : calcFineWeight(netWt, resolvedTunch, item.wstg)
      );

      let stockLocationId = item.stockLocationId;
      const locCode = params.locationId || item.locationId || "";
      if (locCode && !stockLocationId) {
        const loc = await tx.stockLocation.findUnique({
          where: { tenantId_locationId: { tenantId, locationId: locCode } },
          select: { id: true },
        });
        if (loc) stockLocationId = loc.id;
      }

      const movement = await tx.stockMovement.create({
        data: {
          movementId,
          tenantId,
          lotId: item.id,
          productName: item.itemName || item.lot,
          sku: item.sku || item.lot,
          barcode: item.barcode || item.lot,
          movementType: params.movementType,
          referenceType: params.referenceType || "MANUAL",
          referenceId: params.referenceId || "",
          date,
          quantityIn,
          quantityOut,
          grossWeightIn,
          grossWeightOut,
          netWeightIn,
          netWeightOut,
          stoneWeightIn,
          stoneWeightOut,
          tunch: resolvedTunch,
          goldFineWeight: resolvedFine,
          rate: roundCash(params.rate || item.ratePerGram || 0),
          unitCost,
          totalValue: totalVal,
          stockLocationId: stockLocationId || null,
          locationId: locCode,
          locationName: params.locationName || item.warehouse || "",
          batchId: params.batchId || item.batchNumber || "",
          userId: params.userId || "SYSTEM",
          userName: params.userName || "Admin",
          remarks: params.remarks || "",
        },
      });

      let newPieces = item.pieces || 0;
      let newGross = curGross;
      let newNet = curNet;
      let newStockValue = toDec(item.currentStockValue);
      let lastPurchaseDate = item.lastPurchaseDate;
      let lastSaleDate = item.lastSaleDate;

      if (isInbound) {
        newPieces = newPieces + quantityIn;
        newGross = roundMetal(addDec(curGross, grossWeightIn));
        newNet = roundMetal(addDec(curNet, netWeightIn));
        if (params.totalValue !== undefined && params.totalValue !== null && Number(params.totalValue) > 0) {
          newStockValue = roundCash(addDec(newStockValue, params.totalValue));
        } else if (toDec(item.ratePerGram).gt(0)) {
          newStockValue = roundCash(mulDec(newNet, item.ratePerGram));
        } else {
          newStockValue = toDec(0);
        }
        if (params.movementType === "PURCHASE") {
          lastPurchaseDate = date;
        }
      } else if (isOutbound) {
        newGross = maxDec(0, roundMetal(subDec(curGross, grossWeightOut)));
        newNet = maxDec(0, roundMetal(subDec(curNet, netWeightOut)));
        newPieces = Math.max(0, newPieces - quantityOut);

        if (newNet.lte(0)) {
          newStockValue = toDec(0);
        } else if (params.totalValue !== undefined && params.totalValue !== null && Number(params.totalValue) > 0) {
          newStockValue = maxDec(0, roundCash(subDec(newStockValue, params.totalValue)));
        } else if (toDec(item.ratePerGram).gt(0)) {
          newStockValue = roundCash(mulDec(newNet, item.ratePerGram));
        } else {
          newStockValue = toDec(0);
        }
        if (params.movementType === "SALE") {
          lastSaleDate = date;
        }
      }

      const effTunch = addDec(decNum(item.tunch) || 91.6, item.wstg || 0);
      let finalAvailableQty = 0;
      let finalGoldFine = toDec(0);
      let finalSilverFine = toDec(item.silverFineWeight);
      let finalStatus = item.status;

      if (newNet.lte(0) && newGross.lte(0)) {
        newPieces = 0;
        finalAvailableQty = 0;
        newGross = toDec(0);
        newNet = toDec(0);
        finalGoldFine = toDec(0);
        finalSilverFine = toDec(0);
        newStockValue = toDec(0);
        finalStatus = params.movementType === "KARIGAR_ISSUE" ? "Issued to Karigar" : "Out of Stock";
      } else {
        finalAvailableQty = Math.max(0, newPieces - (item.reservedQuantity || 0));
        finalGoldFine = calcFineWeight(newNet, effTunch, 0);
        if (newStockValue.lte(0) && toDec(item.ratePerGram).gt(0)) {
          newStockValue = roundCash(mulDec(newNet, item.ratePerGram));
        }
        const isLowPieces = newPieces > 0 && newPieces <= (item.reorderLevel || 2);
        const isLowWeight = toDec(item.minimumStock).gt(0) && newNet.lte(item.minimumStock);
        finalStatus = isLowPieces || isLowWeight ? "Low Stock" : "In Stock";
      }

      await tx.inventoryLot.update({
        where: { id: item.id },
        data: {
          pieces: newPieces,
          availableQuantity: finalAvailableQty,
          currentGrossWeight: newGross,
          grossWeight: newGross,
          currentNetWeight: newNet,
          weight: newNet,
          goldFineWeight: finalGoldFine,
          silverFineWeight: finalSilverFine,
          currentStockValue: newStockValue,
          status: finalStatus,
          lastPurchaseDate,
          lastSaleDate,
        },
      });

      if (
        params.movementType !== "KARIGAR_ISSUE" &&
        params.movementType !== "KARIGAR_RESTOCK" &&
        params.referenceType !== "JOBWORK"
      ) {
        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "INVENTORY",
            subModule: params.referenceType || "STOCK_MOVEMENT",
            transactionType: params.movementType,
            transactionDate: date,
            referenceType: params.referenceType || "MANUAL",
            referenceId: params.referenceId || movementId,
            referenceNumber: params.referenceId || movementId,
            productId: item.id,
            productName: item.itemName || item.lot,
            sku: item.sku || item.lot,
            barcode: item.barcode || item.lot,
            category: item.category || "",
            locationId: locCode,
            locationName: params.locationName || item.warehouse || "",
            quantity: qty,
            unit: "Pcs",
            grossWeight: decNum(grossWt),
            stoneWeight: decNum(stoneWt),
            netWeight: decNum(netWt),
            purity: decNum(resolvedTunch),
            fineWeight: decNum(resolvedFine),
            rate: decNum(params.rate || item.ratePerGram || 0),
            amount: decNum(totalVal),
            totalAmount: decNum(totalVal),
            debitAmount: 0,
            creditAmount: 0,
            inQuantity: quantityIn,
            outQuantity: quantityOut,
            inWeight: decNum(netWeightIn),
            outWeight: decNum(netWeightOut),
            inFineWeight: isInbound ? decNum(resolvedFine) : 0,
            outFineWeight: isOutbound ? decNum(resolvedFine) : 0,
            performedBy: params.userName || "Admin",
            performedByUserId: params.userId || "",
            notes: params.remarks || `${params.movementType} stock movement`,
          },
          tx
        );
      }

      return serializeStockMovement(movement);
    };

    if (parentTx) {
      return runner(parentTx);
    }
    return prisma.$transaction(async (tx) => runner(tx));
  }

  public static async addStock(params: StockChangeParams, parentTx?: DbClient) {
    return this.recordMovement(params, parentTx);
  }

  public static async removeStock(params: StockChangeParams, parentTx?: DbClient) {
    return this.recordMovement(params, parentTx);
  }

  public static async adjustStock(params: {
    tenantId?: string;
    productId: string;
    locationId?: string;
    locationName?: string;
    physicalQuantity: number;
    physicalGrossWeight?: number;
    physicalNetWeight?: number;
    reason: string;
    remarks?: string;
    userId?: string;
    userName?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const item = await this.findLotForUpdate(tenantId, params.productId, tx);
      if (!item) throw new Error(`Product '${params.productId}' not found.`);

      const sysQty = item.pieces || 0;
      const sysGrossWt = toDec(item.currentGrossWeight);
      const sysNetWt = toDec(item.currentNetWeight);

      const qtyDiff = params.physicalQuantity - sysQty;
      const physGrossWt =
        params.physicalGrossWeight !== undefined
          ? roundMetal(params.physicalGrossWeight)
          : sysQty > 0
          ? roundMetal(mulDec(sysGrossWt.div(sysQty), params.physicalQuantity))
          : toDec(0);
      const physNetWt =
        params.physicalNetWeight !== undefined
          ? roundMetal(params.physicalNetWeight)
          : sysQty > 0
          ? roundMetal(mulDec(sysNetWt.div(sysQty), params.physicalQuantity))
          : toDec(0);

      const grossWtDiff = roundMetal(subDec(physGrossWt, sysGrossWt));
      const netWtDiff = roundMetal(subDec(physNetWt, sysNetWt));

      const isIncrease = qtyDiff >= 0;
      const movementType: MovementType = isIncrease ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";

      const seq = await SequenceService.nextSequence(tenantId, "ADJ", "", tx);
      const adjNumber = `ADJ-${Date.now()}-${seq}`;

      const adjustment = await tx.stockAdjustment.create({
        data: {
          adjustmentNumber: adjNumber,
          tenantId,
          lotId: item.id,
          productName: item.itemName || item.lot,
          sku: item.sku || item.lot,
          barcode: item.barcode || item.lot,
          stockLocationId: item.stockLocationId || null,
          locationId: params.locationId || item.locationId || "",
          locationName: params.locationName || item.warehouse || "",
          adjustmentType: isIncrease ? "INCREASE" : "DECREASE",
          systemQuantity: sysQty,
          physicalQuantity: params.physicalQuantity,
          quantityDiff: qtyDiff,
          systemGrossWeight: sysGrossWt,
          physicalGrossWeight: physGrossWt,
          grossWeightDiff: grossWtDiff,
          systemNetWeight: sysNetWt,
          physicalNetWeight: physNetWt,
          netWeightDiff: netWtDiff,
          unitCost: roundCash(item.ratePerGram || 0),
          totalValueDiff: roundCash(mulDec(item.ratePerGram || 0, netWtDiff.abs())),
          reason: params.reason || "Physical Count Correction",
          remarks: params.remarks || "",
          createdBy: params.userName || "Admin",
          status: "CONFIRMED",
        },
      });

      const movement = await this.recordMovement(
        {
          tenantId,
          productId: item.id,
          movementType,
          referenceType: "ADJUSTMENT",
          referenceId: adjNumber,
          quantity: Math.abs(qtyDiff),
          grossWeight: decNum(grossWtDiff.abs()),
          netWeight: decNum(netWtDiff.abs()),
          rate: decNum(item.ratePerGram || 0),
          locationId: params.locationId,
          locationName: params.locationName,
          userId: params.userId,
          userName: params.userName,
          remarks: `Adjustment: ${params.reason}. ${params.remarks || ""}`,
          allowNegativeStock: true,
        },
        tx
      );

      return { adjustment: serializeStockAdjustment(adjustment), movement };
    });
  }

  public static async transferStock(params: {
    tenantId?: string;
    fromLocationId: string;
    fromLocationName: string;
    toLocationId: string;
    toLocationName: string;
    productId: string;
    quantity: number;
    grossWeight?: number;
    netWeight?: number;
    remarks?: string;
    userName?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const item = await this.findLotForUpdate(tenantId, params.productId, tx);
      if (!item) throw new Error(`Product '${params.productId}' not found.`);

      const seq = await SequenceService.nextSequence(tenantId, "TRF", "", tx);
      const transferNum = `TRF-${Date.now()}-${seq}`;

      const [fromLoc, toLoc] = await Promise.all([
        tx.stockLocation.findUnique({ where: { tenantId_locationId: { tenantId, locationId: params.fromLocationId } }, select: { id: true } }),
        tx.stockLocation.findUnique({ where: { tenantId_locationId: { tenantId, locationId: params.toLocationId } }, select: { id: true } }),
      ]);

      const unitCost = roundCash(item.ratePerGram || 0);
      const netWt = roundMetal(params.netWeight || 0);
      const grWt = roundMetal(params.grossWeight || 0);
      const totalVal = roundCash(mulDec(unitCost, netWt.gt(0) ? netWt : params.quantity));

      const transfer = await tx.stockTransfer.create({
        data: {
          transferNumber: transferNum,
          tenantId,
          fromStockLocationId: fromLoc?.id || null,
          fromLocationId: params.fromLocationId,
          fromLocationName: params.fromLocationName,
          toStockLocationId: toLoc?.id || null,
          toLocationId: params.toLocationId,
          toLocationName: params.toLocationName,
          totalQuantity: params.quantity,
          totalGrossWeight: grWt,
          totalNetWeight: netWt,
          totalValue: totalVal,
          status: "SENT",
          createdBy: params.userName || "Admin",
          remarks: params.remarks || "",
          items: {
            create: [
              {
                lotId: item.id,
                productName: item.itemName || item.lot,
                sku: item.sku || item.lot,
                barcode: item.barcode || item.lot,
                quantity: params.quantity,
                grossWeight: grWt,
                netWeight: netWt,
                unitCost,
                totalValue: totalVal,
              },
            ],
          },
        },
        include: { items: true },
      });

      const transferOutMovement = await this.recordMovement(
        {
          tenantId,
          productId: item.id,
          movementType: "TRANSFER_OUT",
          referenceType: "TRANSFER",
          referenceId: transferNum,
          quantity: params.quantity,
          grossWeight: decNum(grWt),
          netWeight: decNum(netWt),
          locationId: params.fromLocationId,
          locationName: params.fromLocationName,
          userName: params.userName,
          remarks: `Transferred to ${params.toLocationName}`,
        },
        tx
      );

      return { transfer: serializeStockTransfer(transfer), transferOutMovement };
    });
  }

  public static async receiveTransfer(transferId: string, userName?: string, tenantIdParam?: string) {
    return prisma.$transaction(async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(tenantIdParam, tx);
      const transfer = await tx.stockTransfer.findFirst({
        where: {
          tenantId,
          OR: [...(isUuid(transferId) ? [{ id: transferId }] : []), { transferNumber: transferId }],
        },
        include: { items: true },
      });
      if (!transfer) throw new Error("Stock Transfer record not found.");
      if (transfer.status === "RECEIVED") throw new Error("Transfer has already been received.");

      await tx.stockTransfer.update({
        where: { id: transfer.id },
        data: { status: "RECEIVED", approvedBy: userName || "Admin" },
      });

      const itemObj = transfer.items[0];
      if (!itemObj) throw new Error("Transfer has no line items.");

      const transferInMovement = await this.recordMovement(
        {
          tenantId: transfer.tenantId,
          productId: itemObj.lotId,
          movementType: "TRANSFER_IN",
          referenceType: "TRANSFER",
          referenceId: transfer.transferNumber,
          quantity: itemObj.quantity,
          grossWeight: decNum(itemObj.grossWeight),
          netWeight: decNum(itemObj.netWeight),
          locationId: transfer.toLocationId,
          locationName: transfer.toLocationName,
          userName: userName || "Admin",
          remarks: `Received from ${transfer.fromLocationName}`,
        },
        tx
      );

      return transferInMovement;
    });
  }

  public static async reverseMovement(referenceType: string, referenceId: string, remarks?: string, parentTx?: DbClient, tenantIdParam?: string) {
    const runner = async (tx: DbClient) => {
      const tenantId = tenantIdParam ? await BootstrapService.resolveTenantId(tenantIdParam, tx) : undefined;
      const movements = await tx.stockMovement.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          referenceType,
          referenceId,
          isCancelled: false,
        },
      });
      const reversals = [];

      for (const mov of movements) {
        let reverseType: MovementType = "STOCK_IN";
        if (mov.movementType === "PURCHASE") reverseType = "PURCHASE_RETURN";
        else if (mov.movementType === "SALE") reverseType = "SALE_RETURN";
        else if (mov.movementType === "PURCHASE_RETURN") reverseType = "PURCHASE";
        else if (mov.movementType === "SALE_RETURN") reverseType = "SALE";
        else if (mov.movementType === "STOCK_IN") reverseType = "STOCK_OUT";
        else if (mov.movementType === "STOCK_OUT") reverseType = "STOCK_IN";
        else if (mov.movementType === "ADJUSTMENT_IN") reverseType = "ADJUSTMENT_OUT";
        else if (mov.movementType === "ADJUSTMENT_OUT") reverseType = "ADJUSTMENT_IN";
        else if (mov.movementType === "TRANSFER_IN") reverseType = "TRANSFER_OUT";
        else if (mov.movementType === "TRANSFER_OUT") reverseType = "TRANSFER_IN";
        else if (mov.movementType === "KARIGAR_ISSUE") reverseType = "KARIGAR_RESTOCK";
        else if (mov.movementType === "KARIGAR_RESTOCK") reverseType = "KARIGAR_ISSUE";
        else if (mov.movementType === "PRODUCTION_IN") reverseType = "PRODUCTION_OUT";
        else if (mov.movementType === "PRODUCTION_OUT") reverseType = "PRODUCTION_IN";

        const qty = mov.quantityIn || mov.quantityOut;
        const grossWt = decNum(mov.grossWeightIn.gt(0) ? mov.grossWeightIn : mov.grossWeightOut);
        const netWt = decNum(mov.netWeightIn.gt(0) ? mov.netWeightIn : mov.netWeightOut);

        const rev = await this.recordMovement(
          {
            tenantId: mov.tenantId,
            productId: mov.lotId,
            movementType: reverseType,
            referenceType: `CANCEL_${referenceType}`,
            referenceId: mov.referenceId,
            quantity: qty,
            grossWeight: grossWt,
            netWeight: netWt,
            rate: decNum(mov.rate),
            unitCost: decNum(mov.unitCost),
            totalValue: decNum(mov.totalValue),
            locationId: mov.locationId,
            locationName: mov.locationName,
            remarks: `Reversal of ${mov.movementId}. ${remarks || ""}`,
            allowNegativeStock: true,
          },
          tx
        );
        reversals.push(rev);
      }

      return reversals;
    };

    if (parentTx) return runner(parentTx);
    return prisma.$transaction(async (tx) => runner(tx));
  }

  public static async recalculateInventory(productId?: string, tenantIdParam?: string, parentTx?: DbClient): Promise<{ processed: number }> {
    const runner = async (tx: DbClient) => {
      const tenantId = await BootstrapService.resolveTenantId(tenantIdParam, tx);
      const items = await tx.inventoryLot.findMany({
        where: {
          tenantId,
          ...(productId
            ? {
                OR: [
                  ...(isUuid(productId) ? [{ id: productId }] : []),
                  { lot: productId },
                  { sku: productId },
                ],
              }
            : {}),
        },
      });

      let count = 0;
      for (const item of items) {
        const movements = await tx.stockMovement.findMany({
          where: { tenantId, lotId: item.id, isCancelled: false },
          orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        });

        let currentQty = item.openingQuantity || 0;
        let currentGrossWt = toDec(item.openingGrossWeight);
        let currentNetWt = toDec(item.openingNetWeight);
        let currentVal = toDec(item.openingValue);

        for (const m of movements) {
          currentQty += (m.quantityIn || 0) - (m.quantityOut || 0);
          currentGrossWt = subDec(addDec(currentGrossWt, m.grossWeightIn), m.grossWeightOut);
          currentNetWt = subDec(addDec(currentNetWt, m.netWeightIn), m.netWeightOut);

          if (["OPENING", "PURCHASE", "STOCK_IN", "SALE_RETURN", "ADJUSTMENT_IN", "PRODUCTION_IN", "FOUND"].includes(m.movementType)) {
            currentVal = addDec(currentVal, m.totalValue);
          } else {
            currentVal = maxDec(0, subDec(currentVal, m.totalValue));
          }
        }

        let finalGross = maxDec(0, roundMetal(currentGrossWt));
        let finalNet = maxDec(0, roundMetal(currentNetWt));
        let remPcs = Math.max(0, currentQty);
        let finalVal = maxDec(0, roundCash(currentVal));
        const effTunch = addDec(decNum(item.tunch) || 91.6, item.wstg || 0);

        let availableQty = 0;
        let fineGold = toDec(0);
        let silverFine = toDec(item.silverFineWeight);
        let status = "Out of Stock";

        if (finalNet.lte(0) && finalGross.lte(0)) {
          remPcs = 0;
          finalGross = toDec(0);
          finalNet = toDec(0);
          finalVal = toDec(0);
          silverFine = toDec(0);
          status = "Out of Stock";
        } else {
          availableQty = Math.max(0, remPcs - (item.reservedQuantity || 0));
          fineGold = calcFineWeight(finalNet, effTunch, 0);
          if (finalVal.lte(0) && toDec(item.ratePerGram).gt(0)) {
            finalVal = roundCash(mulDec(finalNet, item.ratePerGram));
          }
          status = remPcs <= (item.reorderLevel || 2) || finalNet.lte(50) ? "Low Stock" : "In Stock";
        }

        await tx.inventoryLot.update({
          where: { id: item.id },
          data: {
            pieces: remPcs,
            availableQuantity: availableQty,
            currentGrossWeight: finalGross,
            grossWeight: finalGross,
            currentNetWeight: finalNet,
            weight: finalNet,
            goldFineWeight: fineGold,
            silverFineWeight: silverFine,
            currentStockValue: finalVal,
            status,
          },
        });
        count++;
      }

      return { processed: count };
    };

    if (parentTx) return runner(parentTx);
    return prisma.$transaction(async (tx) => runner(tx));
  }
}
