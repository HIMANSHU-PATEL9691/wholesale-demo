import mongoose from "mongoose";
import InventoryLot, { IInventoryLot } from "../models/InventoryLot";
import StockMovement, { MovementType, IStockMovement } from "../models/StockMovement";
import StockAdjustment from "../models/StockAdjustment";
import StockTransfer from "../models/StockTransfer";
import LedgerEntry from "../models/LedgerEntry";
import { LedgerService } from "./LedgerService";

export interface StockChangeParams {
  tenantId?: string;
  productId: string; // Lot number or Mongo ID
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

export class InventoryService {
  /**
   * Main Accounting Engine Method: Record a Stock Movement
   * Every stock change MUST create a StockMovement document.
   */
  public static async recordMovement(params: StockChangeParams): Promise<IStockMovement> {
    const tenantId = params.tenantId || "default-tenant";
    const qty = Math.max(0, params.quantity || 0);
    const grossWt = Math.max(0, params.grossWeight || 0);
    const netWt = Math.max(0, params.netWeight || 0);
    const stoneWt = Math.max(0, params.stoneWeight || 0);
    const date = params.date || new Date();

    // Find target InventoryLot
    let item: IInventoryLot | null = null;
    if (params.productId.match(/^[0-9a-fA-F]{24}$/)) {
      item = await InventoryLot.findById(params.productId);
    }
    if (!item) {
      item = await InventoryLot.findOne({
        $or: [{ _id: params.productId }, { lot: params.productId }, { sku: params.productId }, { barcode: params.productId }],
      });
    }

    if (!item) {
      throw new Error(`Inventory item '${params.productId}' not found.`);
    }

    const isInbound = [
      "OPENING",
      "PURCHASE",
      "SALE_RETURN",
      "STOCK_IN",
      "ADJUSTMENT_IN",
      "TRANSFER_IN",
      "FOUND",
      "PRODUCTION_IN",
      "KARIGAR_RESTOCK",
    ].includes(params.movementType);

    const isOutbound = [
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
    ].includes(params.movementType);

    const quantityIn = isInbound ? qty : 0;
    const quantityOut = isOutbound ? qty : 0;
    const grossWeightIn = isInbound ? grossWt : 0;
    const grossWeightOut = isOutbound ? grossWt : 0;
    const netWeightIn = isInbound ? netWt : 0;
    const netWeightOut = isOutbound ? netWt : 0;
    const stoneWeightIn = isInbound ? stoneWt : 0;
    const stoneWeightOut = isOutbound ? stoneWt : 0;

    // Check stock availability for outbound movements if negative stock is disabled
    if (isOutbound && !params.allowNegativeStock) {
      const currentAvailablePcs = item.pieces || 0;
      const currentAvailableNet = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);

      // If net weight is specified, validate net weight stock; if only pcs specified, validate pcs stock
      if (netWt > 0 && currentAvailableNet > 0 && netWt > currentAvailableNet) {
        throw new Error(`Insufficient stock weight available for '${item.itemName || item.lot}'. Available: ${currentAvailableNet}g, Requested: ${netWt}g.`);
      } else if (netWt === 0 && qty > currentAvailablePcs && currentAvailablePcs > 0) {
        throw new Error(`Insufficient stock available for '${item.itemName || item.lot}'. Requested: ${qty}, Available: ${currentAvailablePcs}.`);
      }
    }

    const unitCost = params.unitCost || item.ratePerGram || 0;
    const totalVal = params.totalValue || (unitCost > 0 ? unitCost * (netWt || qty) : 0);

    const movementId = `MV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const resolvedTunch = params.tunch !== undefined && params.tunch !== null
      ? params.tunch
      : (item.tunch || (item.purity ? Number(item.purity.replace(/[^0-9.]/g, '')) : 0) || (item.itemName?.toLowerCase().includes("fine") ? 99.9 : 91.6));

    const resolvedFine = params.goldFineWeight !== undefined && params.goldFineWeight !== null
      ? params.goldFineWeight
      : (item.goldFineWeight || parseFloat(((netWt * (resolvedTunch + (item.wstg || 0))) / 100).toFixed(3)));

    const movement = await StockMovement.create({
      movementId,
      tenantId,
      productId: String(item._id),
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
      rate: params.rate || item.ratePerGram || 0,
      unitCost,
      totalValue: totalVal,
      locationId: params.locationId || item.locationId || "",
      locationName: params.locationName || item.warehouse || "",

      batchId: params.batchId || item.batchNumber || "",
      userId: params.userId || "SYSTEM",
      userName: params.userName || "Admin",
      remarks: params.remarks || "",
    });

    // Update Product Stock Summaries atomically
    const curNet = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);
    const curGross = item.currentGrossWeight !== undefined && item.currentGrossWeight !== null ? Number(item.currentGrossWeight) : Number(item.grossWeight || 0);

    if (isInbound) {
      item.pieces = (item.pieces || 0) + quantityIn;
      item.currentGrossWeight = Number((curGross + grossWeightIn).toFixed(3));
      item.currentNetWeight = Number((curNet + netWeightIn).toFixed(3));
      item.weight = item.currentNetWeight;
      item.grossWeight = item.currentGrossWeight;
      if (params.totalValue !== undefined && params.totalValue !== null && Number(params.totalValue) > 0) {
        item.currentStockValue = (item.currentStockValue || 0) + Number(params.totalValue);
      } else if (item.ratePerGram && Number(item.ratePerGram) > 0) {
        item.currentStockValue = Math.round(item.currentNetWeight * Number(item.ratePerGram));
      } else {
        item.currentStockValue = 0;
      }
      if (params.movementType === "PURCHASE") {
        item.lastPurchaseDate = date;
      }
    } else if (isOutbound) {
      item.currentGrossWeight = Math.max(0, Number((curGross - grossWeightOut).toFixed(3)));
      item.currentNetWeight = Math.max(0, Number((curNet - netWeightOut).toFixed(3)));
      item.weight = item.currentNetWeight;
      item.grossWeight = item.currentGrossWeight;

      let remPcs = Math.max(0, (item.pieces || 0) - quantityOut);
      if (item.currentNetWeight <= 0 && item.currentGrossWeight <= 0) {
        remPcs = 0;
      } else if (remPcs <= 0 && (item.currentNetWeight > 0 || item.currentGrossWeight > 0)) {
        remPcs = 1;
      }
      item.pieces = remPcs;

      if (item.currentNetWeight <= 0) {
        item.currentStockValue = 0;
      } else if (params.totalValue !== undefined && params.totalValue !== null && Number(params.totalValue) > 0) {
        item.currentStockValue = Math.max(0, (item.currentStockValue || 0) - Number(params.totalValue));
      } else if (item.ratePerGram && Number(item.ratePerGram) > 0) {
        item.currentStockValue = Math.round(item.currentNetWeight * Number(item.ratePerGram));
      } else {
        item.currentStockValue = 0;
      }
      if (params.movementType === "SALE") {
        item.lastSaleDate = date;
      }
    }

    const effTunch = (Number(item.tunch) || 91.6) + (Number(item.wstg) || 0);
    if (item.currentNetWeight <= 0 && item.currentGrossWeight <= 0) {
      item.pieces = 0;
      item.availableQuantity = 0;
      item.currentGrossWeight = 0;
      item.grossWeight = 0;
      item.currentNetWeight = 0;
      item.weight = 0;
      item.goldFineWeight = 0;
      item.silverFineWeight = 0;
      item.currentStockValue = 0;
      item.status = params.movementType === "KARIGAR_ISSUE" ? "Issued to Karigar" : "Out of Stock";
    } else {
      if (item.pieces <= 0 && (item.currentNetWeight > 0 || item.currentGrossWeight > 0)) {
        item.pieces = 1;
      }
      item.availableQuantity = Math.max(0, item.pieces - (item.reservedQuantity || 0));
      item.goldFineWeight = Number(((item.currentNetWeight * effTunch) / 100).toFixed(3));
      if (item.currentStockValue === undefined || item.currentStockValue === null || item.currentStockValue <= 0) {
        if (item.ratePerGram && Number(item.ratePerGram) > 0) {
          item.currentStockValue = Math.round(item.currentNetWeight * Number(item.ratePerGram));
        } else {
          item.currentStockValue = 0;
        }
      }
      const isLowPieces = item.pieces > 0 && item.pieces <= (item.reorderLevel || 2);
      const isLowWeight = (item.minimumStock || 0) > 0 && item.currentNetWeight <= item.minimumStock;
      item.status = isLowPieces || isLowWeight ? "Low Stock" : "In Stock";
    }
    await item.save();

    // Universal Ledger Entry Recording
    try {
      // If movement is part of Jobwork, syncJobworkLedgerEntries handles the UniversalLedgerEntry with complete party and stage traceability
      if (params.movementType === "KARIGAR_ISSUE" || params.movementType === "KARIGAR_RESTOCK" || params.referenceType === "JOBWORK") {
        return movement;
      }

      await LedgerService.recordTransaction({
        tenantId,
        module: "INVENTORY",
        subModule: params.referenceType || "STOCK_MOVEMENT",
        transactionType: params.movementType,
        transactionDate: date,
        referenceType: params.referenceType || "MANUAL",
        referenceId: params.referenceId || movementId,
        referenceNumber: params.referenceId || movementId,
        productId: String(item._id),
        productName: item.itemName || item.lot,
        sku: item.sku || item.lot,
        barcode: item.barcode || item.lot,
        category: item.category || "",
        locationId: params.locationId || item.locationId || "",
        locationName: params.locationName || item.warehouse || "",

        quantity: qty,
        unit: "Pcs",
        grossWeight: grossWt,
        stoneWeight: stoneWt,
        netWeight: netWt,
        purity: resolvedTunch,
        fineWeight: resolvedFine,
        rate: params.rate || item.ratePerGram || 0,
        amount: totalVal,
        totalAmount: totalVal,
        debitAmount: 0,
        creditAmount: 0,
        inQuantity: quantityIn,
        outQuantity: quantityOut,
        inWeight: netWeightIn,
        outWeight: netWeightOut,
        inFineWeight: isInbound ? resolvedFine : 0,
        outFineWeight: isOutbound ? resolvedFine : 0,
        performedBy: params.userName || "Admin",
        performedByUserId: params.userId || "",
        notes: params.remarks || `${params.movementType} stock movement`,
      });
    } catch (uErr) {
      console.warn("[InventoryService Universal Ledger Warning]", uErr);
    }

    return movement;
  }

  /**
   * Helper: Add Stock (Purchase, Stock In, Sales Return, Found, etc.)
   */
  public static async addStock(params: StockChangeParams): Promise<IStockMovement> {
    return this.recordMovement(params);
  }

  /**
   * Helper: Remove Stock (Sale, Purchase Return, Stock Out, Damage, etc.)
   */
  public static async removeStock(params: StockChangeParams): Promise<IStockMovement> {
    return this.recordMovement(params);
  }

  /**
   * Helper: Record Stock Adjustment
   */
  public static async adjustStock(params: {
    tenantId?: string;
    productId: string;
    locationId?: string;
    locationName?: string;
    physicalQuantity: number;
    physicalGrossWeight?: number;
    physicalNetWeight?: number;
    reason: "Physical Count Correction" | "Damage" | "Missing Stock" | "Found Stock" | "Data Correction" | "Opening Correction" | "Other";
    remarks?: string;
    userId?: string;
    userName?: string;
  }): Promise<{ adjustment: any; movement: IStockMovement }> {
    let item: IInventoryLot | null = null;
    if (params.productId.match(/^[0-9a-fA-F]{24}$/)) {
      item = await InventoryLot.findById(params.productId);
    }
    if (!item) {
      item = await InventoryLot.findOne({ lot: params.productId });
    }
    if (!item) throw new Error(`Product '${params.productId}' not found.`);

    const sysQty = item.pieces || 0;
    const sysGrossWt = item.currentGrossWeight || item.grossWeight || 0;
    const sysNetWt = item.currentNetWeight || item.weight || 0;

    const qtyDiff = params.physicalQuantity - sysQty;
    const physGrossWt = params.physicalGrossWeight ?? (sysQty > 0 ? (sysGrossWt / sysQty) * params.physicalQuantity : 0);
    const physNetWt = params.physicalNetWeight ?? (sysQty > 0 ? (sysNetWt / sysQty) * params.physicalQuantity : 0);

    const grossWtDiff = physGrossWt - sysGrossWt;
    const netWtDiff = physNetWt - sysNetWt;

    const isIncrease = qtyDiff >= 0;
    const movementType: MovementType = isIncrease ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";

    const adjNumber = `ADJ-${Date.now()}`;
    const adjustment = await StockAdjustment.create({
      adjustmentNumber: adjNumber,
      tenantId: params.tenantId || "default-tenant",
      productId: String(item._id),
      productName: item.itemName || item.lot,
      sku: item.sku || item.lot,
      barcode: item.barcode || item.lot,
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
      unitCost: item.ratePerGram || 0,
      totalValueDiff: (item.ratePerGram || 0) * Math.abs(netWtDiff),
      reason: params.reason,
      remarks: params.remarks || "",
      createdBy: params.userName || "Admin",
      status: "CONFIRMED",
    });

    const movement = await this.recordMovement({
      tenantId: params.tenantId,
      productId: String(item._id),
      movementType,
      referenceType: "ADJUSTMENT",
      referenceId: adjNumber,
      quantity: Math.abs(qtyDiff),
      grossWeight: Math.abs(grossWtDiff),
      netWeight: Math.abs(netWtDiff),
      rate: item.ratePerGram || 0,
      locationId: params.locationId,
      locationName: params.locationName,
      userId: params.userId,
      userName: params.userName,
      remarks: `Adjustment: ${params.reason}. ${params.remarks || ""}`,
      allowNegativeStock: true,
    });

    return { adjustment, movement };
  }

  /**
   * Helper: Inter-Location Transfer (SENT & RECEIVED)
   */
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
  }): Promise<{ transfer: any; transferOutMovement: IStockMovement }> {
    let item: IInventoryLot | null = null;
    if (params.productId.match(/^[0-9a-fA-F]{24}$/)) {
      item = await InventoryLot.findById(params.productId);
    }
    if (!item) {
      item = await InventoryLot.findOne({ lot: params.productId });
    }
    if (!item) throw new Error(`Product '${params.productId}' not found.`);

    const transferNum = `TRF-${Date.now()}`;
    const transfer = await StockTransfer.create({
      transferNumber: transferNum,
      tenantId: params.tenantId || "default-tenant",
      fromLocationId: params.fromLocationId,
      fromLocationName: params.fromLocationName,
      toLocationId: params.toLocationId,
      toLocationName: params.toLocationName,
      items: [
        {
          productId: String(item._id),
          productName: item.itemName || item.lot,
          sku: item.sku || item.lot,
          barcode: item.barcode || item.lot,
          quantity: params.quantity,
          grossWeight: params.grossWeight || 0,
          netWeight: params.netWeight || 0,
          unitCost: item.ratePerGram || 0,
          totalValue: (item.ratePerGram || 0) * (params.netWeight || params.quantity),
        },
      ],
      totalQuantity: params.quantity,
      totalGrossWeight: params.grossWeight || 0,
      totalNetWeight: params.netWeight || 0,
      totalValue: (item.ratePerGram || 0) * (params.netWeight || params.quantity),
      status: "SENT",
      createdBy: params.userName || "Admin",
      remarks: params.remarks || "",
    });

    // Record TRANSFER_OUT from source location
    const transferOutMovement = await this.recordMovement({
      tenantId: params.tenantId,
      productId: String(item._id),
      movementType: "TRANSFER_OUT",
      referenceType: "TRANSFER",
      referenceId: transferNum,
      quantity: params.quantity,
      grossWeight: params.grossWeight || 0,
      netWeight: params.netWeight || 0,
      locationId: params.fromLocationId,
      locationName: params.fromLocationName,
      userName: params.userName,
      remarks: `Transferred to ${params.toLocationName}`,
    });

    return { transfer, transferOutMovement };
  }

  /**
   * Receive Inter-Location Transfer
   */
  public static async receiveTransfer(transferId: string, userName?: string): Promise<IStockMovement> {
    const transfer = await StockTransfer.findOne({
      $or: [{ _id: transferId }, { transferNumber: transferId }],
    });
    if (!transfer) throw new Error("Stock Transfer record not found.");
    if (transfer.status === "RECEIVED") throw new Error("Transfer has already been received.");

    transfer.status = "RECEIVED";
    transfer.approvedBy = userName || "Admin";
    await transfer.save();

    const itemObj = transfer.items[0];
    const transferInMovement = await this.recordMovement({
      tenantId: transfer.tenantId,
      productId: itemObj.productId,
      movementType: "TRANSFER_IN",
      referenceType: "TRANSFER",
      referenceId: transfer.transferNumber,
      quantity: itemObj.quantity,
      grossWeight: itemObj.grossWeight,
      netWeight: itemObj.netWeight,
      locationId: transfer.toLocationId,
      locationName: transfer.toLocationName,
      userName: userName || "Admin",
      remarks: `Received from ${transfer.fromLocationName}`,
    });

    return transferInMovement;
  }

  /**
   * Reverse / Cancel Movement (Cancellation Accounting Logic)
   */
  public static async reverseMovement(referenceType: string, referenceId: string, remarks?: string): Promise<IStockMovement[]> {
    const movements = await StockMovement.find({ referenceType, referenceId });
    const reversals: IStockMovement[] = [];

    for (const mov of movements) {
      let reverseType: MovementType;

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
      else reverseType = "STOCK_IN";

      const qty = mov.quantityIn || mov.quantityOut;
      const grossWt = mov.grossWeightIn || mov.grossWeightOut;
      const netWt = mov.netWeightIn || mov.netWeightOut;

      const rev = await this.recordMovement({
        tenantId: mov.tenantId,
        productId: mov.productId,
        movementType: reverseType,
        referenceType: `CANCEL_${referenceType}`,
        referenceId: mov.referenceId,
        quantity: qty,
        grossWeight: grossWt,
        netWeight: netWt,
        rate: mov.rate,
        unitCost: mov.unitCost,
        totalValue: mov.totalValue,
        locationId: mov.locationId,
        locationName: mov.locationName,
        remarks: `Reversal of ${mov.movementId}. ${remarks || ""}`,
        allowNegativeStock: true,
      });

      reversals.push(rev);
    }

    return reversals;
  }

  /**
   * Recalculate Inventory Balances from StockMovement Ledger
   */
  public static async recalculateInventory(productId?: string, tenantId = "default-tenant"): Promise<{ processed: number }> {
    const filter: any = { tenantId };
    if (productId) {
      filter.$or = [{ _id: productId }, { lot: productId }, { sku: productId }];
    }

    const items = await InventoryLot.find(filter);
    let count = 0;

    for (const item of items) {
      const movements = await StockMovement.find({ tenantId, productId: String(item._id) }).sort({ date: 1, _id: 1 });

      let currentQty = item.openingQuantity || 0;
      let currentGrossWt = item.openingGrossWeight || 0;
      let currentNetWt = item.openingNetWeight || 0;
      let currentVal = item.openingValue || 0;

      for (const m of movements) {
        currentQty += (m.quantityIn || 0) - (m.quantityOut || 0);
        currentGrossWt += (m.grossWeightIn || 0) - (m.grossWeightOut || 0);
        currentNetWt += (m.netWeightIn || 0) - (m.netWeightOut || 0);
        
        if (m.movementType === "OPENING" || m.movementType === "PURCHASE" || m.movementType === "STOCK_IN" || m.movementType === "SALE_RETURN" || m.movementType === "ADJUSTMENT_IN") {
          currentVal += m.totalValue || 0;
        } else {
          currentVal = Math.max(0, currentVal - (m.totalValue || 0));
        }
      }

      item.currentGrossWeight = Math.max(0, Number(currentGrossWt.toFixed(3)));
      item.currentNetWeight = Math.max(0, Number(currentNetWt.toFixed(3)));
      item.weight = item.currentNetWeight;
      item.grossWeight = item.currentGrossWeight;

      let remPcs = Math.max(0, currentQty);
      if (item.currentNetWeight > 0 && remPcs < 1) {
        remPcs = 1;
      } else if (item.currentNetWeight <= 0) {
        remPcs = 0;
      }
      item.pieces = remPcs;

      item.currentStockValue = Math.max(0, currentVal);
      const effTunch = (Number(item.tunch) || 91.6) + (Number(item.wstg) || 0);

      if (item.currentNetWeight <= 0 && item.currentGrossWeight <= 0) {
        item.pieces = 0;
        item.availableQuantity = 0;
        item.currentGrossWeight = 0;
        item.grossWeight = 0;
        item.currentNetWeight = 0;
        item.weight = 0;
        item.goldFineWeight = 0;
        item.silverFineWeight = 0;
        item.currentStockValue = 0;
        item.status = "Out of Stock";
      } else {
        item.availableQuantity = Math.max(0, item.pieces - (item.reservedQuantity || 0));
        item.goldFineWeight = Number(((item.currentNetWeight * effTunch) / 100).toFixed(3));
        if ((!item.currentStockValue || item.currentStockValue <= 0) && item.ratePerGram && item.ratePerGram > 0) {
          item.currentStockValue = Math.round(item.currentNetWeight * item.ratePerGram);
        }
        item.status = item.pieces <= (item.reorderLevel || 2) || item.currentNetWeight <= 50 ? "Low Stock" : "In Stock";
      }

      await item.save();
      count++;
    }

    return { processed: count };
  }
}
