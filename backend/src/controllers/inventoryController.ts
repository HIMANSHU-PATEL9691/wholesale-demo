import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { InventoryService, MovementType } from "../services/InventoryService";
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
} from "../utils/decimal";
import {
  serializeInventoryLot,
  serializeStockMovement,
  serializeStockTransfer,
  serializeAuditLog,
  serializeStockLocation,
} from "../utils/serializer";

function buildSyncedLotResponse(item: any) {
  const base = serializeInventoryLot(item);
  if (!base) return null;

  let curNet =
    item.currentNetWeight !== undefined && item.currentNetWeight !== null
      ? toDec(item.currentNetWeight)
      : toDec(item.weight);
  let curGross =
    item.currentGrossWeight !== undefined && item.currentGrossWeight !== null
      ? toDec(item.currentGrossWeight)
      : toDec(item.grossWeight);
  let curPcs =
    item.pieces !== undefined && item.pieces !== null
      ? Number(item.pieces)
      : item.openingQuantity !== undefined
      ? Number(item.openingQuantity)
      : 0;

  if (curNet.lte(0) && curGross.lte(0) && curPcs <= 0) {
    return {
      ...base,
      pieces: 0,
      availableQuantity: 0,
      currentNetWeight: 0,
      currentGrossWeight: 0,
      weight: 0,
      grossWeight: 0,
      goldFineWeight: 0,
      currentStockValue: 0,
      status: item.status === "Issued to Karigar" ? "Issued to Karigar" : "Out of Stock",
    };
  }

  const tunch = toDec(item.tunch, 91.6);
  const wstg = toDec(item.wstg, 0);
  const calcFine = curNet.gt(0) ? calcFineWeight(curNet, tunch, wstg) : toDec(0);

  if (curPcs <= 0 && (curNet.gt(0) || curGross.gt(0))) {
    curPcs = 1;
  }

  const rateVal = toDec(item.ratePerGram);
  const storedVal = toDec(item.currentStockValue);
  const stockVal = storedVal.gt(0) ? storedVal : rateVal.gt(0) ? roundCash(mulDec(curNet, rateVal)) : toDec(0);

  return {
    ...base,
    pieces: curPcs,
    availableQuantity: Math.max(0, curPcs - Number(item.reservedQuantity || 0)),
    currentNetWeight: decNum(curNet),
    currentGrossWeight: decNum(curGross),
    weight: decNum(curNet),
    grossWeight: decNum(curGross),
    goldFineWeight: decNum(calcFine),
    currentStockValue: decNum(stockVal),
  };
}

// GET /api/inventory
export const getLots = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const locationId = req.query.locationId as string;
    const category = req.query.category as string;
    const status = req.query.status as string;
    const search = req.query.search as string;

    const where: Prisma.InventoryLotWhereInput = { tenantId };
    if (locationId && locationId !== "ALL") where.locationId = locationId;
    if (category && category !== "ALL") where.category = category;
    if (status && status !== "ALL") where.status = status;

    if (search) {
      const qs = String(search).trim();
      where.OR = [
        { itemName: { contains: qs, mode: "insensitive" } },
        { lot: { contains: qs, mode: "insensitive" } },
        { sku: { contains: qs, mode: "insensitive" } },
        { barcode: { contains: qs, mode: "insensitive" } },
        { designNumber: { contains: qs, mode: "insensitive" } },
        { category: { contains: qs, mode: "insensitive" } },
        { brand: { contains: qs, mode: "insensitive" } },
      ];
    }

    const lots = await prisma.inventoryLot.findMany({
      where,
      orderBy: { updatedAt: "desc" },
    });

    res.json(lots.map(buildSyncedLotResponse));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/:id
export const getLotById = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    let lot = null;
    if (isUuid(id)) {
      lot = await prisma.inventoryLot.findFirst({ where: { id, tenantId } });
    }
    if (!lot) {
      lot = await prisma.inventoryLot.findFirst({
        where: {
          tenantId,
          OR: [{ lot: id }, { sku: id }, { barcode: id }],
        },
      });
    }

    if (!lot) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.json(buildSyncedLotResponse(lot));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

function mapLotCreateData(tenantId: string, body: any, stockLocationId: string | null, supplierId: string | null) {
  const lotCode = String(body.lot || "").trim();
  const sku = String(body.sku || lotCode).trim();
  const barcode = String(body.barcode || lotCode).trim();
  const itemName = String(body.itemName || lotCode).trim();

  const initialPcs = Number(
    body.pieces !== undefined && body.pieces !== null && body.pieces !== ""
      ? body.pieces
      : body.openingQuantity !== undefined && body.openingQuantity !== null && body.openingQuantity !== ""
      ? body.openingQuantity
      : 0
  );
  const initialNet = roundMetal(body.weight || body.netWeight || body.openingNetWeight || body.currentNetWeight || 0);
  const initialGross = roundMetal(body.grossWeight || body.openingGrossWeight || body.currentGrossWeight || initialNet || 0);
  const lessWt = roundMetal(body.lessWeight || 0);
  const stoneWt = roundMetal(body.stoneWeight || 0);
  const purity = String(body.purity || "916 (22K)");
  const tunch = roundPurity(
    body.tunch !== undefined && Number(body.tunch) > 0 ? body.tunch : parsePurityValue(purity, itemName)
  );
  const wstg = roundPurity(body.wstg || 0);
  const calcGoldFine = calcFineWeight(initialNet, tunch, wstg);
  const isSilver = `${body.metal || ""} ${body.unit || ""} ${itemName}`.toLowerCase().includes("silv");

  return {
    data: {
      tenantId,
      lot: lotCode,
      sku,
      barcode,
      itemName,
      productCode: String(body.productCode || ""),
      category: String(body.category || "Gold Jewellery"),
      subCategory: String(body.subCategory || "Necklace"),
      brand: String(body.brand || "Ankit Jewellers"),
      collectionName: String(body.collectionName || "Bridal 2026"),
      designNumber: String(body.designNumber || ""),
      hsnSac: String(body.hsnSac || "7113"),
      gstRate: roundPurity(body.gstRate !== undefined ? body.gstRate : 3.0),
      unit: String(body.unit || "Pcs"),
      productType: String(body.productType || "Finished Product"),
      metal: String(body.metal || (isSilver ? "Silver" : "Gold")),
      purity,
      stamp: String(body.stamp || "22K"),
      tunch,
      wstg,
      goldFineWeight: isSilver ? toDec(0) : calcGoldFine,
      silverFineWeight: isSilver ? calcGoldFine : toDec(0),
      grossWeight: initialGross,
      weight: initialNet,
      lessWeight: lessWt,
      stoneWeight: stoneWt,
      stoneType: String(body.stoneType || ""),
      stoneQuantity: Number(body.stoneQuantity || 0),
      makingCharge: roundCash(body.makingCharge || 0),
      makingChargeType: String(body.makingChargeType || "Per Gram"),
      ratePerGram: roundCash(body.ratePerGram || 0),
      labourRate: roundCash(body.labourRate || 0),
      labourOn: String(body.labourOn || "Wt"),
      otherCharges: roundCash(body.otherCharges || 0),
      size: String(body.size || ""),
      color: String(body.color || "Yellow Gold"),
      finish: String(body.finish || "Glossy"),
      gender: String(body.gender || "Unisex"),
      occasion: String(body.occasion || "Bridal/Wedding"),
      itemType: String(body.itemType || "General"),
      stockMethod: String(body.stockMethod || "Default"),
      usedInStuding: Boolean(body.usedInStuding),
      allowedLossPercent: roundPurity(body.allowedLossPercent || 0),
      maintainPcStock: body.maintainPcStock !== undefined ? Boolean(body.maintainPcStock) : true,
      lessDetails: body.lessDetails !== undefined ? Boolean(body.lessDetails) : true,
      addWstgPolish: body.addWstgPolish !== undefined ? Boolean(body.addWstgPolish) : true,
      polishPercent: roundPurity(body.polishPercent || 0),
      displayInSale: body.displayInSale !== undefined ? Boolean(body.displayInSale) : true,
      displayInPurchase: body.displayInPurchase !== undefined ? Boolean(body.displayInPurchase) : true,
      displayInKarigar: body.displayInKarigar !== undefined ? Boolean(body.displayInKarigar) : true,
      displayInReports: body.displayInReports !== undefined ? Boolean(body.displayInReports) : true,
      material: String(body.material || ""),
      plating: String(body.plating || ""),
      polish: String(body.polish || ""),
      baseMetal: String(body.baseMetal || ""),
      artificialStone: String(body.artificialStone || ""),
      beads: String(body.beads || ""),
      crystal: String(body.crystal || ""),
      pearl: String(body.pearl || ""),
      openingQuantity: initialPcs,
      openingGrossWeight: initialGross,
      openingNetWeight: initialNet,
      openingValue: roundCash(body.openingValue || 0),
      pieces: 0,
      currentGrossWeight: toDec(0),
      currentNetWeight: toDec(0),
      currentStockValue: toDec(0),
      reservedQuantity: Number(body.reservedQuantity || 0),
      availableQuantity: 0,
      minimumStock: roundMetal(body.minimumStock !== undefined ? body.minimumStock : 1),
      maximumStock: roundMetal(body.maximumStock !== undefined ? body.maximumStock : 100),
      reorderLevel: Number(body.reorderLevel !== undefined ? body.reorderLevel : 5),
      reorderQuantity: Number(body.reorderQuantity !== undefined ? body.reorderQuantity : 10),
      warehouse: String(body.warehouse || ""),
      locationId: String(
        body.locationId || (body.warehouse ? String(body.warehouse).toUpperCase().replace(/\s+/g, "_") : "MAIN_VAULT")
      ),
      stockLocationId,
      supplier: String(body.supplier || ""),
      supplierId,
      batchNumber: String(body.batchNumber || ""),
      status: initialPcs > 0 || initialNet.gt(0) ? "In Stock" : "Out of Stock",
      remark: String(body.remark || ""),
    },
    initialPcs,
    initialGross,
    initialNet,
    tunch,
  };
}

// POST /api/inventory
export const createLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const body = { ...req.body };

    const result = await prisma.$transaction(async (tx) => {
      if (!body.lot) {
        const seq = await SequenceService.nextSequence(tenantId, "LOT", "", tx);
        body.lot = `LOT-${Date.now()}-${seq}`;
      }

      const dup = await tx.inventoryLot.findUnique({
        where: { tenantId_lot: { tenantId, lot: String(body.lot).trim() } },
      });
      if (dup) {
        const seq = await SequenceService.nextSequence(tenantId, "LOT", "", tx);
        body.lot = `${body.lot}-${seq}`;
      }

      const locCode = String(
        body.locationId || (body.warehouse ? String(body.warehouse).toUpperCase().replace(/\s+/g, "_") : "MAIN_VAULT")
      );
      const loc = await tx.stockLocation.findUnique({
        where: { tenantId_locationId: { tenantId, locationId: locCode } },
        select: { id: true },
      });

      let supplierId: string | null = null;
      if (body.supplierId && isUuid(body.supplierId)) {
        supplierId = body.supplierId;
      } else if (body.supplier) {
        const sup = await tx.supplier.findFirst({
          where: { tenantId, name: { equals: String(body.supplier).trim(), mode: "insensitive" } },
          select: { id: true },
        });
        if (sup) supplierId = sup.id;
      }

      const mapped = mapLotCreateData(tenantId, body, loc?.id || null, supplierId);
      let lot = await tx.inventoryLot.create({ data: mapped.data });

      if (mapped.initialPcs > 0 || mapped.initialNet.gt(0) || mapped.initialGross.gt(0)) {
        await InventoryService.recordMovement(
          {
            tenantId,
            productId: lot.id,
            movementType: "OPENING",
            referenceType: "OPENING",
            referenceId: lot.lot,
            quantity: mapped.initialPcs,
            grossWeight: decNum(mapped.initialGross),
            netWeight: decNum(mapped.initialNet),
            stoneWeight: decNum(lot.stoneWeight),
            tunch: decNum(mapped.tunch),
            rate: decNum(lot.ratePerGram),
            totalValue:
              decNum(lot.openingValue) > 0
                ? decNum(lot.openingValue)
                : decNum(lot.ratePerGram) > 0
                ? decNum(roundCash(mulDec(lot.ratePerGram, mapped.initialNet)))
                : 0,
            locationId: lot.locationId,
            locationName: lot.warehouse || lot.locationId,
            batchId: lot.batchNumber,
            userName: req.user?.name || "System Admin",
            remarks: lot.remark || "Opening Stock Entry",
          },
          tx
        );
        lot = (await tx.inventoryLot.findUnique({ where: { id: lot.id } })) || lot;
      }

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "CREATE",
          module: "INVENTORY",
          recordId: lot.id,
          recordTitle: `${lot.itemName} (${lot.lot})`,
          newValue: serializeInventoryLot(lot),
          notes: `Created Inventory Lot ${lot.lot}`,
        },
        tx
      );

      return lot;
    });

    res.status(201).json(buildSyncedLotResponse(result));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// PUT /api/inventory/:id
export const updateLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const body = { ...req.body };

    const existing = isUuid(id)
      ? await prisma.inventoryLot.findFirst({ where: { id, tenantId } })
      : await prisma.inventoryLot.findFirst({
          where: { tenantId, OR: [{ lot: id }, { sku: id }, { barcode: id }] },
        });

    if (!existing) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      let net = toDec(existing.currentNetWeight);
      if (body.weight !== undefined && Number(body.weight) > 0) net = roundMetal(body.weight);
      else if (body.currentNetWeight !== undefined && Number(body.currentNetWeight) > 0) net = roundMetal(body.currentNetWeight);
      else if (body.weight !== undefined) net = roundMetal(body.weight);
      else if (body.currentNetWeight !== undefined) net = roundMetal(body.currentNetWeight);

      let gr = toDec(existing.currentGrossWeight);
      if (body.grossWeight !== undefined && Number(body.grossWeight) > 0) gr = roundMetal(body.grossWeight);
      else if (body.currentGrossWeight !== undefined && Number(body.currentGrossWeight) > 0) gr = roundMetal(body.currentGrossWeight);
      else if (body.grossWeight !== undefined) gr = roundMetal(body.grossWeight);
      else if (body.currentGrossWeight !== undefined) gr = roundMetal(body.currentGrossWeight);
      if (gr.lte(0) && net.gt(0)) gr = net;

      const pcs =
        body.pieces !== undefined
          ? Number(body.pieces)
          : body.openingQuantity !== undefined
          ? Number(body.openingQuantity)
          : existing.pieces;

      const wasOutOfStock =
        existing.status === "Out of Stock" ||
        (toDec(existing.currentNetWeight).lte(0) && existing.pieces <= 0);

      const tunchVal = roundPurity(body.tunch ?? existing.tunch ?? 91.6);
      const wstgVal = roundPurity(body.wstg ?? existing.wstg ?? 0);
      const fineGold = calcFineWeight(net, tunchVal, wstgVal);
      const isSilver = `${body.unit || existing.unit} ${body.metal || existing.metal}`.toLowerCase().includes("silv");

      const rateVal = roundCash(body.ratePerGram ?? existing.ratePerGram ?? 0);
      const lbrVal = roundCash(body.labourRate ?? existing.labourRate ?? 0);
      const lbrOnVal = String(body.labourOn ?? existing.labourOn ?? "Wt");
      const otherVal = roundCash(body.otherCharges ?? existing.otherCharges ?? 0);

      let lbrAmt = toDec(0);
      if (lbrOnVal === "Pc") lbrAmt = mulDec(pcs > 0 ? pcs : 1, lbrVal);
      else if (lbrOnVal === "%") lbrAmt = divDec(mulDec(mulDec(net, rateVal), lbrVal), 100);
      else lbrAmt = mulDec(net, lbrVal);

      let stockVal = toDec(existing.currentStockValue);
      if (rateVal.gt(0)) {
        stockVal = roundCash(addDec(addDec(mulDec(net, rateVal), lbrVal.gt(0) ? lbrAmt : 0), otherVal));
      } else if (otherVal.gt(0) && body.ratePerGram === undefined) {
        stockVal = otherVal;
      } else if (rateVal.eq(0) && body.ratePerGram !== undefined) {
        stockVal = toDec(0);
      }

      const prevPcs = existing.pieces;
      const prevNet = toDec(existing.currentNetWeight);
      const prevGross = toDec(existing.currentGrossWeight);

      const saved = await tx.inventoryLot.update({
        where: { id: existing.id },
        data: {
          itemName: body.itemName !== undefined ? String(body.itemName) : existing.itemName,
          category: body.category !== undefined ? String(body.category) : existing.category,
          subCategory: body.subCategory !== undefined ? String(body.subCategory) : existing.subCategory,
          brand: body.brand !== undefined ? String(body.brand) : existing.brand,
          designNumber: body.designNumber !== undefined ? String(body.designNumber) : existing.designNumber,
          unit: body.unit !== undefined ? String(body.unit) : existing.unit,
          metal: body.metal !== undefined ? String(body.metal) : existing.metal,
          purity: body.purity !== undefined ? String(body.purity) : existing.purity,
          stamp: body.stamp !== undefined ? String(body.stamp) : existing.stamp,
          tunch: tunchVal,
          wstg: wstgVal,
          goldFineWeight: isSilver ? existing.goldFineWeight : fineGold,
          silverFineWeight: isSilver ? fineGold : existing.silverFineWeight,
          ratePerGram: rateVal,
          labourRate: lbrVal,
          labourOn: lbrOnVal,
          otherCharges: otherVal,
          warehouse: body.warehouse !== undefined ? String(body.warehouse) : existing.warehouse,
          locationId: body.locationId !== undefined ? String(body.locationId) : existing.locationId,
          remark: body.remark !== undefined ? String(body.remark) : existing.remark,
          reorderLevel: body.reorderLevel !== undefined ? Number(body.reorderLevel) : existing.reorderLevel,
          pieces: net.gt(0) || pcs > 0 ? pcs : 0,
          availableQuantity:
            net.gt(0) || pcs > 0 ? Math.max(0, pcs - Number(body.reservedQuantity ?? existing.reservedQuantity ?? 0)) : 0,
          currentNetWeight: net,
          weight: net,
          currentGrossWeight: gr,
          grossWeight: gr,
          currentStockValue: stockVal,
          status: net.gt(0) || pcs > 0 ? "In Stock" : "Out of Stock",
        },
      });

      // Record compensating stock movement if weight/pieces changed directly via edit
      const deltaPcs = saved.pieces - prevPcs;
      const deltaNet = subDec(saved.currentNetWeight, prevNet);
      const deltaGross = subDec(saved.currentGrossWeight, prevGross);
      if (deltaPcs !== 0 || !deltaNet.eq(0) || !deltaGross.eq(0)) {
        const isIn = deltaNet.gt(0) || (deltaNet.eq(0) && deltaPcs > 0);
        const seq = await SequenceService.nextSequence(tenantId, "MV", "", tx);
        await tx.stockMovement.create({
          data: {
            tenantId,
            movementId: `MV-EDIT-${Date.now()}-${seq}`,
            lotId: saved.id,
            stockLocationId: saved.stockLocationId,
            productName: saved.itemName,
            sku: saved.sku,
            barcode: saved.barcode,
            movementType: wasOutOfStock && isIn ? "STOCK_IN" : isIn ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
            referenceType: wasOutOfStock ? "RESTOCK" : "MANUAL_EDIT",
            referenceId: saved.lot,
            quantityIn: isIn ? Math.abs(deltaPcs) : 0,
            quantityOut: !isIn ? Math.abs(deltaPcs) : 0,
            grossWeightIn: isIn ? deltaGross.abs() : toDec(0),
            grossWeightOut: !isIn ? deltaGross.abs() : toDec(0),
            netWeightIn: isIn ? deltaNet.abs() : toDec(0),
            netWeightOut: !isIn ? deltaNet.abs() : toDec(0),
            tunch: tunchVal,
            goldFineWeight: calcFineWeight(deltaNet.abs(), tunchVal, wstgVal),
            rate: rateVal,
            unitCost: rateVal,
            totalValue: roundCash(mulDec(rateVal, deltaNet.abs())),
            locationId: saved.locationId,
            locationName: saved.warehouse || saved.locationId,
            userName: req.user?.name || "System Admin",
            remarks: wasOutOfStock ? "Manual Restock / Edit Product" : "Direct Stock Update",
          },
        });
      }

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "UPDATE",
          module: "INVENTORY",
          recordId: saved.id,
          recordTitle: `${saved.itemName} (${saved.lot})`,
          oldValue: serializeInventoryLot(existing),
          newValue: serializeInventoryLot(saved),
          notes: `Updated inventory lot ${saved.lot}`,
        },
        tx
      );

      return saved;
    });

    res.json(buildSyncedLotResponse(updated));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// DELETE /api/inventory/:id
export const deleteLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const archiveMode = req.query.archive === "true";

    const existing = isUuid(id)
      ? await prisma.inventoryLot.findFirst({ where: { id, tenantId } })
      : await prisma.inventoryLot.findFirst({
          where: { tenantId, OR: [{ lot: id }, { sku: id }, { barcode: id }] },
        });

    if (!existing) {
      res.status(404).json({ error: "Inventory item not found" });
      return;
    }

    const [invItemCount, poItemCount, jobCount, movementCount] = await Promise.all([
      prisma.invoiceItem.count({ where: { lotId: existing.id } }),
      prisma.purchaseOrderItem.count({ where: { lotId: existing.id } }),
      prisma.jobwork.count({
        where: { tenantId, OR: [{ sourceLotId: existing.id }, { savedLotId: existing.id }] },
      }),
      prisma.stockMovement.count({
        where: { tenantId, lotId: existing.id, referenceType: { notIn: ["OPENING", "MANUAL_EDIT"] } },
      }),
    ]);

    if (invItemCount > 0 || poItemCount > 0 || jobCount > 0 || movementCount > 0) {
      if (archiveMode) {
        const archived = await prisma.inventoryLot.update({
          where: { id: existing.id },
          data: { isActive: false, status: "Archived" },
        });
        res.json({
          message: "Inventory item archived softly; all historical invoices, purchases, and movements preserved",
          deleted: serializeInventoryLot(archived),
          archived: true,
        });
        return;
      }

      res.status(409).json({
        error:
          "Cannot permanently delete an inventory item referenced by invoices, purchases, jobworks, or stock movements. Pass ?archive=true to deactivate it without erasing history.",
        invoiceItems: invItemCount,
        purchaseOrderItems: poItemCount,
        jobworks: jobCount,
        movements: movementCount,
      });
      return;
    }

    const deleted = await prisma.$transaction(async (tx) => {
      await tx.stockAdjustment.deleteMany({ where: { tenantId, lotId: existing.id } });
      await tx.stockMovement.deleteMany({ where: { tenantId, lotId: existing.id } });
      const del = await tx.inventoryLot.delete({ where: { id: existing.id } });
      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "DELETE",
          module: "INVENTORY",
          recordId: del.id,
          recordTitle: `${del.itemName} (${del.lot})`,
          oldValue: serializeInventoryLot(del),
          notes: `Deleted unreferenced inventory item ${del.lot}`,
        },
        tx
      );
      return del;
    });

    res.json({ message: "Inventory item deleted successfully", deleted: serializeInventoryLot(deleted) });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/ledger
export const getInventoryLedger = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const productId = req.query.productId as string;
    const movementType = req.query.movementType as string;
    const locationId = req.query.locationId as string;
    const dateFrom = req.query.dateFrom as string;
    const dateTo = req.query.dateTo as string;

    const where: Prisma.StockMovementWhereInput = { tenantId, isCancelled: false };
    if (productId && productId !== "ALL") {
      where.OR = [
        ...(isUuid(productId) ? [{ lotId: productId }] : []),
        { sku: productId },
        { barcode: productId },
        { lot: { lot: productId } },
      ];
    }
    if (movementType && movementType !== "ALL") where.movementType = movementType;
    if (locationId && locationId !== "ALL") where.locationId = locationId;

    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo);
    }

    const rawMovements = await prisma.stockMovement.findMany({
      where,
      include: { lot: true },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });

    let runningQty = 0;
    let runningGrossWt = toDec(0);
    let runningNetWt = toDec(0);
    let runningVal = toDec(0);

    const inboundSet = new Set([
      "OPENING",
      "PURCHASE",
      "STOCK_IN",
      "SALE_RETURN",
      "ADJUSTMENT_IN",
      "TRANSFER_IN",
      "FOUND",
      "KARIGAR_RESTOCK",
    ]);

    const ledger = rawMovements.map((m) => {
      const inQty = m.quantityIn || 0;
      const outQty = m.quantityOut || 0;
      const inGrossWt = toDec(m.grossWeightIn);
      const outGrossWt = toDec(m.grossWeightOut);
      const inNetWt = toDec(m.netWeightIn);
      const outNetWt = toDec(m.netWeightOut);

      const qty = Math.max(inQty, outQty);
      const netWt = inNetWt.gt(outNetWt) ? inNetWt : outNetWt;
      const grossWt = inGrossWt.gt(outGrossWt) ? inGrossWt : outGrossWt;
      const effGross = grossWt.gt(0) ? grossWt : netWt;

      const resolvedTunch =
        m.tunch !== null && toDec(m.tunch).gt(0)
          ? toDec(m.tunch)
          : m.lot && toDec(m.lot.tunch).gt(0)
          ? toDec(m.lot.tunch)
          : toDec(parsePurityValue(m.lot?.purity, m.productName || m.lot?.itemName));

      const resolvedFine =
        m.goldFineWeight !== null && toDec(m.goldFineWeight).gt(0)
          ? toDec(m.goldFineWeight)
          : calcFineWeight(netWt, resolvedTunch, m.lot?.wstg || 0);

      const openingQty = runningQty;
      const openingGrossWt = decNum(runningGrossWt);
      const openingNetWt = decNum(runningNetWt);

      runningQty += inQty - outQty;
      runningGrossWt = roundMetal(subDec(addDec(runningGrossWt, inGrossWt), outGrossWt));
      runningNetWt = roundMetal(subDec(addDec(runningNetWt, inNetWt), outNetWt));

      if (inboundSet.has(m.movementType)) {
        runningVal = addDec(runningVal, m.totalValue);
      } else {
        runningVal = maxDec(0, subDec(runningVal, m.totalValue));
      }

      const serialized = serializeStockMovement(m);
      return {
        ...serialized,
        quantity: qty,
        netWeight: decNum(netWt),
        grossWeight: decNum(effGross),
        tunch: decNum(resolvedTunch),
        goldFineWeight: decNum(resolvedFine),
        itemName: m.productName || m.lot?.itemName || "Gold Item",
        lotCode: m.barcode || m.sku || m.lot?.lot || m.lotId,
        openingQty,
        closingQty: runningQty,
        openingGrossWt,
        closingGrossWt: decNum(runningGrossWt),
        openingNetWt,
        closingNetWt: decNum(runningNetWt),
        closingVal: decNum(roundCash(runningVal)),
      };
    });

    res.json(ledger.reverse());
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/:id/ledger
export const getProductStockLedger = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const item = isUuid(id)
      ? await prisma.inventoryLot.findFirst({ where: { id, tenantId } })
      : await prisma.inventoryLot.findFirst({
          where: { tenantId, OR: [{ lot: id }, { sku: id }, { barcode: id }] },
        });

    if (!item) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const movements = await prisma.stockMovement.findMany({
      where: { tenantId, lotId: item.id, isCancelled: false },
      orderBy: { date: "asc" },
    });

    const summary = {
      openingQty: item.openingQuantity || 0,
      totalPurchased: movements.filter((m) => m.movementType === "PURCHASE").reduce((s, m) => s + m.quantityIn, 0),
      totalSold: movements.filter((m) => m.movementType === "SALE").reduce((s, m) => s + m.quantityOut, 0),
      salesReturn: movements.filter((m) => m.movementType === "SALE_RETURN").reduce((s, m) => s + m.quantityIn, 0),
      purchaseReturn: movements.filter((m) => m.movementType === "PURCHASE_RETURN").reduce((s, m) => s + m.quantityOut, 0),
      adjustments: movements
        .filter((m) => m.movementType.includes("ADJUSTMENT"))
        .reduce((s, m) => s + (m.quantityIn - m.quantityOut), 0),
      transfers: movements
        .filter((m) => m.movementType.includes("TRANSFER"))
        .reduce((s, m) => s + (m.quantityIn - m.quantityOut), 0),
      damaged: movements
        .filter((m) => m.movementType === "DAMAGE" || m.movementType === "LOST")
        .reduce((s, m) => s + m.quantityOut, 0),
      currentQty: item.pieces || 0,
      availableQty: item.availableQuantity || 0,
      grossWeight: decNum(item.currentGrossWeight) || decNum(item.grossWeight),
      netWeight: decNum(item.currentNetWeight) || decNum(item.weight),
      stockValue: decNum(item.currentStockValue),
    };

    res.json({
      product: buildSyncedLotResponse(item),
      summary,
      movements: movements.map(serializeStockMovement),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/adjustment
export const createStockAdjustment = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const result = await InventoryService.adjustStock({
      ...req.body,
      tenantId,
      userId: req.user?.userId || "",
      userName: req.user?.name || req.body.userName || "Admin",
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/transfer
export const createStockTransfer = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const result = await InventoryService.transferStock({
      ...req.body,
      tenantId,
      userName: req.user?.name || req.body.userName || "Admin",
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/transfers/:id/receive
export const receiveStockTransfer = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const movement = await InventoryService.receiveTransfer(id, req.user?.name || req.body.userName, tenantId);
    res.json({ message: "Stock Transfer received successfully", movement });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/transfers
export const getStockTransfers = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const transfers = await prisma.stockTransfer.findMany({
      where: { tenantId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(transfers.map(serializeStockTransfer));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/valuation
export const getStockValuation = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const items = await prisma.inventoryLot.findMany({ where: { tenantId, isActive: true } });

    let totalValAcc = toDec(0);
    let totalQtyAcc = 0;
    let totalNetAcc = toDec(0);

    const itemsValuation = items.map((item) => {
      const netWt = toDec(item.currentNetWeight).gt(0) ? toDec(item.currentNetWeight) : toDec(item.weight);
      const grossWt = toDec(item.currentGrossWeight).gt(0) ? toDec(item.currentGrossWeight) : toDec(item.grossWeight);
      const rate = toDec(item.ratePerGram);
      const storedVal = toDec(item.currentStockValue);
      const totalVal = storedVal.gt(0) ? storedVal : rate.gt(0) ? roundCash(mulDec(netWt, rate)) : toDec(0);
      const avgCost = netWt.gt(0) && totalVal.gt(0) ? divDec(totalVal, netWt) : rate;

      totalValAcc = addDec(totalValAcc, totalVal);
      totalQtyAcc += item.pieces || 0;
      totalNetAcc = addDec(totalNetAcc, netWt);

      return {
        _id: item.id,
        id: item.id,
        lot: item.lot,
        itemName: item.itemName,
        sku: item.sku,
        category: item.category,
        quantity: item.pieces || 0,
        grossWeight: decNum(grossWt),
        netWeight: decNum(netWt),
        averageCost: decNum(roundCash(avgCost)),
        valuation: decNum(totalVal),
      };
    });

    res.json({
      totalValuation: decNum(roundCash(totalValAcc)),
      totalQuantity: totalQtyAcc,
      totalNetWeight: decNum(roundMetal(totalNetAcc)),
      items: itemsValuation,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/low-stock
export const getLowStockItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const items = await prisma.inventoryLot.findMany({
      where: { tenantId, isActive: true },
      orderBy: { pieces: "asc" },
    });
    const lowStock = items.filter((item) => item.pieces <= item.reorderLevel);
    res.json(lowStock.map(buildSyncedLotResponse));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/dead-stock
export const getDeadStockItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const daysParam = Number(req.query.days || 90);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysParam);

    const items = await prisma.inventoryLot.findMany({
      where: {
        tenantId,
        isActive: true,
        pieces: { gt: 0 },
        OR: [{ lastSaleDate: { lte: cutoffDate } }, { lastSaleDate: null }],
      },
    });

    const result = items.map((item) => {
      const lastDate = item.lastSaleDate || item.createdAt;
      const diffTime = Math.abs(Date.now() - new Date(lastDate).getTime());
      const daysUnsold = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { ...buildSyncedLotResponse(item), daysUnsold };
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/locations
export const getLocations = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    let locations = await prisma.stockLocation.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
    if (locations.length === 0) {
      await BootstrapService.ensureDefaults();
      locations = await prisma.stockLocation.findMany({
        where: { tenantId, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      });
    }
    res.json(locations.map(serializeStockLocation));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/locations
export const createLocation = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const locationId = String(req.body.locationId || `LOC-${Date.now()}`).trim().toUpperCase();
    const created = await prisma.stockLocation.create({
      data: {
        tenantId,
        locationId,
        name: String(req.body.name || "New Location").trim(),
        type: String(req.body.type || "Warehouse"),
        address: String(req.body.address || ""),
        city: String(req.body.city || "Jaipur"),
        contactPerson: String(req.body.contactPerson || "Rakesh Mehta"),
        phone: String(req.body.phone || ""),
        isDefault: Boolean(req.body.isDefault),
      },
    });
    res.status(201).json(serializeStockLocation(created));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/recalculate
export const recalculateInventory = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const productId = req.body.productId;
    const result = await InventoryService.recalculateInventory(productId, tenantId);
    res.json({ message: "Inventory recalculated successfully", ...result });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/import
export const importOpeningStock = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const items = Array.isArray(req.body.items) ? req.body.items : [];

    const created = await prisma.$transaction(async (tx) => {
      const lots = [];
      for (const itemData of items) {
        const seq = await SequenceService.nextSequence(tenantId, "IMP", "", tx);
        const lotCode = String(itemData.lot || `LOT-${Date.now()}-${seq}`).trim();
        const mapped = mapLotCreateData(
          tenantId,
          {
            ...itemData,
            lot: lotCode,
            pieces: itemData.pieces ?? itemData.openingQuantity ?? 0,
            grossWeight: itemData.openingGrossWeight ?? itemData.grossWeight ?? 0,
            weight: itemData.openingNetWeight ?? itemData.weight ?? 0,
          },
          null,
          null
        );

        let newLot = await tx.inventoryLot.create({ data: mapped.data });
        if (mapped.initialPcs > 0 || mapped.initialNet.gt(0) || mapped.initialGross.gt(0)) {
          await InventoryService.recordMovement(
            {
              tenantId,
              productId: newLot.id,
              movementType: "OPENING",
              referenceType: "IMPORT",
              referenceId: newLot.lot,
              quantity: mapped.initialPcs,
              grossWeight: decNum(mapped.initialGross),
              netWeight: decNum(mapped.initialNet),
              rate: decNum(newLot.ratePerGram),
              remarks: "Bulk Opening Import",
              userName: req.user?.name || "System Admin",
            },
            tx
          );
          newLot = (await tx.inventoryLot.findUnique({ where: { id: newLot.id } })) || newLot;
        }
        lots.push(buildSyncedLotResponse(newLot));
      }
      return lots;
    });

    res.status(201).json({ message: `${created.length} products imported successfully`, created });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/audit-log
export const getAuditLog = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const logs = await prisma.auditLog.findMany({
      where: { tenantId },
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      take: 100,
    });
    res.json(logs.map(serializeAuditLog));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// DELETE /api/inventory/movements/:id (Non-destructive reversal)
export const deleteStockMovement = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const mov = isUuid(id)
      ? await prisma.stockMovement.findFirst({ where: { id, tenantId } })
      : await prisma.stockMovement.findFirst({ where: { tenantId, movementId: id } });

    if (!mov) {
      res.status(404).json({ error: "Stock movement not found" });
      return;
    }

    if (mov.isCancelled) {
      res.status(400).json({ error: "Stock movement is already cancelled/reversed" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.stockMovement.update({
        where: { id: mov.id },
        data: { isCancelled: true },
      });

      const reverseMap: Record<string, MovementType> = {
        PURCHASE: "PURCHASE_RETURN",
        SALE: "SALE_RETURN",
        PURCHASE_RETURN: "PURCHASE",
        SALE_RETURN: "SALE",
        STOCK_IN: "STOCK_OUT",
        STOCK_OUT: "STOCK_IN",
        ADJUSTMENT_IN: "ADJUSTMENT_OUT",
        ADJUSTMENT_OUT: "ADJUSTMENT_IN",
        TRANSFER_IN: "TRANSFER_OUT",
        TRANSFER_OUT: "TRANSFER_IN",
        OPENING: "ADJUSTMENT_OUT",
      };

      const reverseType = reverseMap[mov.movementType] || (mov.quantityIn > 0 ? "STOCK_OUT" : "STOCK_IN");
      const qty = mov.quantityIn || mov.quantityOut;
      const grossWt = decNum(mov.grossWeightIn.gt(0) ? mov.grossWeightIn : mov.grossWeightOut);
      const netWt = decNum(mov.netWeightIn.gt(0) ? mov.netWeightIn : mov.netWeightOut);

      const compensating = await InventoryService.recordMovement(
        {
          tenantId,
          productId: mov.lotId,
          movementType: reverseType,
          referenceType: `CANCEL_${mov.referenceType}`,
          referenceId: mov.movementId,
          quantity: qty,
          grossWeight: grossWt,
          netWeight: netWt,
          rate: decNum(mov.rate),
          unitCost: decNum(mov.unitCost),
          totalValue: decNum(mov.totalValue),
          locationId: mov.locationId,
          locationName: mov.locationName,
          userName: req.user?.name || "System Admin",
          remarks: `Compensating reversal of ${mov.movementId}`,
          allowNegativeStock: true,
        },
        tx
      );

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "REVERSE",
          module: "INVENTORY",
          recordId: mov.id,
          recordTitle: mov.movementId,
          oldValue: serializeStockMovement(mov),
          newValue: compensating,
          notes: `Reversed stock movement ${mov.movementId}`,
        },
        tx
      );

      return compensating;
    });

    res.json({
      message: "Stock movement reversed cleanly and compensating inventory balance updated",
      reversalMovement: result,
    });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};
