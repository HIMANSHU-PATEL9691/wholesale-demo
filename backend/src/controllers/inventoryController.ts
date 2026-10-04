import mongoose from "mongoose";
import { Request, Response } from "express";
import InventoryLot from "../models/InventoryLot";
import StockMovement from "../models/StockMovement";
import StockTransfer from "../models/StockTransfer";
import StockAdjustment from "../models/StockAdjustment";
import AuditLog from "../models/AuditLog";
import Invoice from "../models/Invoice";
import { InventoryService } from "../services/InventoryService";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import LedgerEntry from "../models/LedgerEntry";
import { ensureDBConnected } from "../config/db";


// GET /api/inventory (Current Stock Table & Filter)
export const getLots = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await ensureDBConnected();
    }
    const locationId = req.query.locationId as string;
    const category = req.query.category as string;
    const status = req.query.status as string;
    const search = req.query.search as string;

    const query: any = {};
    if (req.query.tenantId) {
      query.tenantId = req.query.tenantId;
    }
    if (locationId && locationId !== "ALL") query.locationId = locationId;
    if (category && category !== "ALL") query.category = category;
    if (status && status !== "ALL") query.status = status;

    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [
        { itemName: regex },
        { lot: regex },
        { sku: regex },
        { barcode: regex },
        { designNumber: regex },
        { category: regex },
        { brand: regex },
      ];
    }

    const lots = await InventoryLot.find(query).sort({ updatedAt: -1 }).lean();

    // Ensure currentNetWeight, currentGrossWeight, weight, grossWeight, and goldFineWeight are strictly synced
    const syncedLots = (lots || []).map((item) => {
      let curNet = item.currentNetWeight !== undefined && item.currentNetWeight !== null
        ? Number(item.currentNetWeight)
        : Number(item.weight || 0);
      let curGross = item.currentGrossWeight !== undefined && item.currentGrossWeight !== null
        ? Number(item.currentGrossWeight)
        : Number(item.grossWeight || 0);
      let curPcs = item.pieces !== undefined && item.pieces !== null
        ? Number(item.pieces)
        : (item.openingQuantity !== undefined ? Number(item.openingQuantity) : 0);

      const isOutOfStock = curNet <= 0 && curGross <= 0;

      if (isOutOfStock) {
        return {
          ...item,
          pieces: 0,
          availableQuantity: 0,
          currentNetWeight: 0,
          currentGrossWeight: 0,
          weight: 0,
          grossWeight: 0,
          goldFineWeight: 0,
          currentStockValue: 0,
          status: item.status === "Issued to Karigar" && curNet <= 0 ? "Issued to Karigar" : "Out of Stock",
        };
      }

      const tunch = Number(item.tunch) || 91.6;
      const wstg = Number(item.wstg) || 0;
      const calcFine = curNet > 0 ? parseFloat(((curNet * (tunch + wstg)) / 100).toFixed(3)) : 0;

      if (curPcs <= 0 && (curNet > 0 || curGross > 0)) {
        curPcs = 1;
      }

      const rateVal = Number(item.ratePerGram) || 0;
      const stockVal = item.currentStockValue !== undefined && item.currentStockValue !== null && Number(item.currentStockValue) > 0
        ? Number(item.currentStockValue)
        : (rateVal > 0 ? Math.round(curNet * rateVal) : 0);

      return {
        ...item,
        pieces: curPcs,
        availableQuantity: Math.max(0, curPcs - (Number(item.reservedQuantity) || 0)),
        currentNetWeight: curNet,
        currentGrossWeight: curGross,
        weight: curNet,
        grossWeight: curGross,
        goldFineWeight: calcFine,
        currentStockValue: stockVal,
        status: item.status && item.status !== "Out of Stock" ? item.status : "In Stock",
      };
    });

    res.json(syncedLots);
  } catch (error) {
    console.error("[getLots Error]", error);
    res.json([]);
  }
};

// GET /api/inventory/:id
export const getLotById = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let lot = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      lot = await InventoryLot.findById(id).lean();
    }
    if (!lot) {
      lot = await InventoryLot.findOne({
        $or: [{ lot: id }, { sku: id }, { barcode: id }],
      }).lean();
    }
    if (!lot) {
      res.status(404).json({ error: "Product not found" });
      return;
    }
    res.json(lot);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/inventory (Create Product Master & Optional Opening Stock)
export const createLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body;
    if (!body.tenantId) {
      body.tenantId = "default-tenant";
    }
    const timestamp = Date.now() + Math.floor(Math.random() * 1000);
    if (!body.lot) {
      body.lot = `LOT-${timestamp}`;
    }
    if (!body.sku) {
      body.sku = body.lot;
    }
    if (!body.barcode) {
      body.barcode = body.lot;
    }
    if (!body.itemName) {
      body.itemName = body.lot;
    }

    const initialPcs = Number(
      body.pieces !== undefined && body.pieces !== null && body.pieces !== ""
        ? body.pieces
        : body.openingQuantity !== undefined && body.openingQuantity !== null && body.openingQuantity !== ""
        ? body.openingQuantity
        : 0
    );
    const initialGross = Number(body.grossWeight || body.openingGrossWeight || 0);
    const initialNet = Number(body.weight || body.openingNetWeight || 0);

    body.openingQuantity = initialPcs;
    body.grossWeight = initialGross;
    body.openingGrossWeight = initialGross;
    body.weight = initialNet;
    body.openingNetWeight = initialNet;
    body.pieces = 0;
    body.currentGrossWeight = 0;
    body.currentNetWeight = 0;
    body.currentStockValue = 0;
    body.availableQuantity = 0;

    let lot;
    try {
      lot = await InventoryLot.create(body);
    } catch (err: any) {
      if (err.code === 11000 || err.message?.includes("duplicate")) {
        body.lot = `${body.lot}-${Math.floor(Math.random() * 10000)}`;
        body.sku = body.lot;
        body.barcode = body.lot;
        lot = await InventoryLot.create(body);
      } else {
        throw err;
      }
    }

    // Record Opening Stock Movement if quantity/weight > 0
    if (initialPcs > 0 || initialNet > 0) {
      try {
        await InventoryService.recordMovement({
          tenantId: body.tenantId || "default-tenant",
          productId: String(lot._id),
          movementType: "OPENING",
          referenceType: "OPENING",
          referenceId: lot.lot,
          quantity: initialPcs,
          grossWeight: initialGross,
          netWeight: initialNet,
          stoneWeight: body.stoneWeight || 0,
          rate: body.ratePerGram || 0,
          totalValue: body.openingValue || (body.ratePerGram ? body.ratePerGram * initialNet : 0),
          locationId: body.locationId || (body.warehouse ? String(body.warehouse).toUpperCase().replace(/\s+/g, "_") : ""),
          locationName: body.warehouse || "",
          batchId: body.batchNumber || "",
          remarks: body.remark || "Opening Stock Entry",
        });
        lot = (await InventoryLot.findById(lot._id)) || lot;
      } catch (movErr) {
        console.warn("[recordMovement Warning]", movErr);
      }
    }

    res.status(201).json(lot);
  } catch (error) {
    console.error("[createLot Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// PUT /api/inventory/:id
export const updateLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const body = { ...req.body };

    let existingLot: any = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      existingLot = await InventoryLot.findById(id);
    }
    if (!existingLot) {
      existingLot = await InventoryLot.findOne({
        $or: [{ lot: id }, { sku: id }, { barcode: id }],
      });
    }

    // Determine weight & gross weight with priority to positive numbers
    let net = 0;
    if (body.weight !== undefined && Number(body.weight) > 0) {
      net = Number(body.weight);
    } else if (body.currentNetWeight !== undefined && Number(body.currentNetWeight) > 0) {
      net = Number(body.currentNetWeight);
    } else if (body.openingNetWeight !== undefined && Number(body.openingNetWeight) > 0 && Number(body.pieces || 0) > 0) {
      net = Number(body.openingNetWeight);
    } else if (body.weight !== undefined) {
      net = Number(body.weight);
    } else if (body.currentNetWeight !== undefined) {
      net = Number(body.currentNetWeight);
    }

    let gr = 0;
    if (body.grossWeight !== undefined && Number(body.grossWeight) > 0) {
      gr = Number(body.grossWeight);
    } else if (body.currentGrossWeight !== undefined && Number(body.currentGrossWeight) > 0) {
      gr = Number(body.currentGrossWeight);
    } else if (body.openingGrossWeight !== undefined && Number(body.openingGrossWeight) > 0 && Number(body.pieces || 0) > 0) {
      gr = Number(body.openingGrossWeight);
    } else if (body.grossWeight !== undefined) {
      gr = Number(body.grossWeight);
    } else if (body.currentGrossWeight !== undefined) {
      gr = Number(body.currentGrossWeight);
    }
    if (gr <= 0 && net > 0) gr = net;

    const pcs = Number(body.pieces !== undefined ? body.pieces : (body.openingQuantity ?? existingLot?.pieces ?? 0));

    const wasOutOfStock =
      !existingLot ||
      existingLot.status === "Out of Stock" ||
      (Number(existingLot.currentNetWeight || 0) <= 0 && Number(existingLot.pieces || 0) <= 0);

    if (net > 0 || pcs > 0) {
      body.pieces = pcs;
      body.availableQuantity = Math.max(0, pcs - (Number(body.reservedQuantity || existingLot?.reservedQuantity) || 0));
      body.currentNetWeight = net;
      body.weight = net;
      body.currentGrossWeight = gr;
      body.grossWeight = gr;
      body.status = "In Stock";

      const tunchVal = Number(body.tunch ?? existingLot?.tunch ?? 91.6);
      const wstgVal = Number(body.wstg ?? existingLot?.wstg ?? 0);
      const effTunch = tunchVal + wstgVal;
      body.goldFineWeight = Number(((net * effTunch) / 100).toFixed(3));
      if (String(body.unit || existingLot?.unit || "").toLowerCase().includes("silver")) {
        body.silverFineWeight = body.goldFineWeight;
      }

      const rateVal = Number(body.ratePerGram ?? existingLot?.ratePerGram ?? 0);
      const lbrVal = Number(body.labourRate ?? existingLot?.labourRate ?? 0);
      const lbrOnVal = body.labourOn ?? existingLot?.labourOn ?? "Wt";
      const otherVal = Number(body.otherCharges ?? existingLot?.otherCharges ?? 0);
      const lbrAmt = lbrOnVal === "Pc" ? (pcs > 0 ? pcs : 1) * lbrVal : (lbrOnVal === "%" ? (net * rateVal * lbrVal) / 100 : net * lbrVal);
      if (rateVal > 0) {
        body.currentStockValue = Math.round(net * rateVal + (lbrVal > 0 ? lbrAmt : 0) + otherVal);
      } else if (otherVal > 0 && body.ratePerGram === undefined) {
        body.currentStockValue = otherVal;
      } else if (rateVal === 0 && (body.ratePerGram !== undefined || !existingLot?.currentStockValue)) {
        body.currentStockValue = 0;
      }

      // If item was previously out of stock and is now restocked, log movement
      if (wasOutOfStock) {
        try {
          await StockMovement.create({
            movementId: `MOV-RESTOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            tenantId: existingLot?.tenantId || body.tenantId || "default-tenant",
            productId: String(existingLot?._id || id),
            productName: body.itemName || existingLot?.itemName || "Restocked Item",
            sku: body.sku || existingLot?.sku || existingLot?.lot || id,
            barcode: body.barcode || existingLot?.barcode || existingLot?.lot || id,
            movementType: "STOCK_IN",
            referenceType: "RESTOCK",
            referenceId: existingLot?.lot || body.lot || id,
            date: new Date(),
            quantityIn: pcs,
            quantityOut: 0,
            grossWeightIn: gr,
            grossWeightOut: 0,
            netWeightIn: net,
            netWeightOut: 0,
            stoneWeightIn: 0,
            stoneWeightOut: 0,
            tunch: tunchVal,
            goldFineWeight: body.goldFineWeight || 0,
            rate: rateVal,
            unitCost: rateVal,
            totalValue: body.currentStockValue || 0,
            locationId: body.locationId || existingLot?.locationId || "",
            locationName: body.warehouse || existingLot?.warehouse || "",
            batchId: body.batchNumber || existingLot?.batchNumber || "",
            userId: "SYSTEM",
            userName: "System Admin",
            remarks: `Restocked item (${pcs > 0 ? `${pcs} pcs, ` : ""}${net}g net) via inventory edit`,
          });
        } catch (mErr) {
          console.warn("[Restock Movement Warning]", mErr);
        }
      }
    } else {
      body.pieces = 0;
      body.availableQuantity = 0;
      body.currentNetWeight = 0;
      body.weight = 0;
      body.currentGrossWeight = 0;
      body.grossWeight = 0;
      body.goldFineWeight = 0;
      body.silverFineWeight = 0;
      body.currentStockValue = 0;
      body.status = "Out of Stock";
    }

    let updated = null;
    if (existingLot) {
      updated = await InventoryLot.findByIdAndUpdate(existingLot._id, body, { new: true });
    } else if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await InventoryLot.findByIdAndUpdate(id, body, { new: true });
    } else {
      updated = await InventoryLot.findOneAndUpdate(
        { $or: [{ _id: id }, { lot: id }, { sku: id }] },
        body,
        { new: true }
      );
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// DELETE /api/inventory/:id
export const deleteLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await InventoryLot.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await InventoryLot.findOneAndDelete({ $or: [{ lot: id }, { sku: id }, { barcode: id }] });
    }

    if (deleted) {
      const lotId = String(deleted._id);
      const lotCode = deleted.lot;
      const skuCode = deleted.sku || lotCode;
      const barcodeCode = deleted.barcode || lotCode;
      const itemName = deleted.itemName || deleted.metal || "";

      // 1. Delete all Stock Movements for this lot
      await StockMovement.deleteMany({
        $or: [
          { productId: lotId },
          { productId: lotCode },
          { referenceId: lotCode },
          { referenceId: lotId },
          { barcode: barcodeCode },
          { barcode: lotCode },
          { sku: skuCode },
          { sku: lotCode },
        ],
      });

      // 2. Delete all Universal Ledger Entries for this inventory lot
      await UniversalLedgerEntry.deleteMany({
        $or: [
          { productId: lotId },
          { productId: lotCode },
          { sku: skuCode },
          { sku: lotCode },
          { barcode: barcodeCode },
          { barcode: lotCode },
          { referenceId: lotId },
          { referenceId: lotCode },
          { referenceNumber: lotCode },
          ...(itemName ? [{ productName: itemName, module: "INVENTORY" as const }] : []),
        ],
      });

      // 3. Delete any general LedgerEntry records linked to this lot
      await LedgerEntry.deleteMany({
        $or: [
          { lotId: lotId },
          { lotId: lotCode },
          { barcode: barcodeCode },
          { particulars: { $regex: new RegExp(lotCode.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), "i") } },
        ],
      });
    }

    res.json({ message: "Inventory item and associated movements and ledger records cleared successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};


// GET /api/inventory/ledger (Central Stock Ledger with Running Balances)
export const getInventoryLedger = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = (req.query.tenantId as string) || "default-tenant";
    const productId = req.query.productId as string;
    const movementType = req.query.movementType as string;
    const locationId = req.query.locationId as string;
    const dateFrom = req.query.dateFrom as string;
    const dateTo = req.query.dateTo as string;

    const filter: any = { tenantId };
    if (productId && productId !== "ALL") {
      filter.$or = [{ productId }, { sku: productId }, { barcode: productId }];
    }
    if (movementType && movementType !== "ALL") filter.movementType = movementType;
    if (locationId && locationId !== "ALL") filter.locationId = locationId;

    if (dateFrom || dateTo) {
      filter.date = {};
      if (dateFrom) filter.date.$gte = new Date(dateFrom);
      if (dateTo) filter.date.$lte = new Date(dateTo);
    }

    const rawMovements = await StockMovement.find(filter).sort({ date: 1, _id: 1 }).lean();

    // Clean up & filter out movements for non-existent / deleted items, POs, Jobworks, or Invoices
    const [activeInvoices, activeLots, activePOs, activeJobs] = await Promise.all([
      Invoice.find().select("no billNo _id").lean(),
      InventoryLot.find().select("lot sku barcode _id itemName tunch wstg purity stamp goldFineWeight weight grossWeight").lean(),
      (await import("../models/PurchaseOrder")).default.find().select("poNo billNo _id").lean(),
      (await import("../models/Jobwork")).default.find().select("jobNo _id").lean(),
    ]);

    const activeInvNumbers = new Set(activeInvoices.flatMap((i: any) => [i.no, i.billNo, String(i._id)]).filter(Boolean));
    const activeLotIds = new Set(activeLots.flatMap((l: any) => [l.lot, l.sku, l.barcode, String(l._id)]).filter(Boolean));
    const activePONumbers = new Set(activePOs.flatMap((p: any) => [p.poNo, p.billNo, String(p._id)]).filter(Boolean));
    const activeJobNumbers = new Set(activeJobs.flatMap((j: any) => [j.jobNo, String(j._id)]).filter(Boolean));

    const movements = rawMovements.filter((m: any) => {
      // If movement is linked to a specific lot/product that no longer exists in stock
      if (m.productId && String(m.productId).match(/^[0-9a-fA-F]{24}$/) && !activeLotIds.has(String(m.productId))) {
        return false;
      }
      if (m.referenceType === "INVOICE" || m.referenceType === "CANCEL_INVOICE" || (m.referenceId && String(m.referenceId).startsWith("INV-"))) {
        return activeInvNumbers.has(m.referenceId);
      }
      if (m.referenceType === "PURCHASE" || m.referenceType === "PURCHASE_ORDER" || (m.referenceId && String(m.referenceId).startsWith("PUR-"))) {
        return activePONumbers.has(m.referenceId);
      }
      if (m.referenceType === "JOBWORK" || (m.referenceId && String(m.referenceId).startsWith("JOB-"))) {
        return activeJobNumbers.has(m.referenceId);
      }
      if (m.movementType === "OPENING" || m.referenceType === "IMPORT" || (m.referenceId && String(m.referenceId).startsWith("LOT-"))) {
        return activeLotIds.has(m.referenceId) || activeLotIds.has(m.productId);
      }
      return true;
    });

    // Calculate Chronological Running Balances
    let runningQty = 0;
    let runningGrossWt = 0;
    let runningNetWt = 0;
    let runningVal = 0;

    const ledger = movements.map((m: any) => {
      const inQty = m.quantityIn || 0;
      const outQty = m.quantityOut || 0;
      const inGrossWt = m.grossWeightIn || 0;
      const outGrossWt = m.grossWeightOut || 0;
      const inNetWt = m.netWeightIn || 0;
      const outNetWt = m.netWeightOut || 0;

      const qty = inQty > 0 || outQty > 0 ? Math.max(inQty, outQty) : (m.quantity !== undefined ? Number(m.quantity) : 0);
      const netWt = Math.max(inNetWt, outNetWt) || m.netWeight || m.weight || 0;
      const grossWt = Math.max(inGrossWt, outGrossWt) || m.grossWeight || netWt;

      // Try resolving lot details if missing from movement doc
      const itemLot = activeLots.find(
        (l: any) => String(l._id) === String(m.productId) || l.lot === m.referenceId || l.sku === m.sku || l.barcode === m.barcode
      );

      const resolvedTunch = (m.tunch !== undefined && m.tunch !== null && Number(m.tunch) > 0)
        ? Number(m.tunch)
        : (itemLot?.tunch || (itemLot?.purity ? Number(itemLot.purity.replace(/[^0-9.]/g, '')) : 0) || ((m.productName?.toLowerCase().includes("fine") || itemLot?.itemName?.toLowerCase().includes("fine")) ? 99.9 : 91.6));

      const resolvedFine = (m.goldFineWeight !== undefined && m.goldFineWeight !== null && Number(m.goldFineWeight) > 0)
        ? Number(m.goldFineWeight)
        : (itemLot?.goldFineWeight && Math.abs((itemLot.weight || 0) - netWt) < 0.001
            ? Number(itemLot.goldFineWeight)
            : parseFloat(((netWt * (resolvedTunch + (itemLot?.wstg || 0))) / 100).toFixed(3)));

      const openingQty = runningQty;
      const openingGrossWt = runningGrossWt;
      const openingNetWt = runningNetWt;

      runningQty += inQty - outQty;
      runningGrossWt += inGrossWt - outGrossWt;
      runningNetWt += inNetWt - outNetWt;

      if (["OPENING", "PURCHASE", "STOCK_IN", "SALE_RETURN", "ADJUSTMENT_IN", "FOUND", "KARIGAR_RESTOCK"].includes(m.movementType)) {
        runningVal += m.totalValue || 0;
      } else {
        runningVal = Math.max(0, runningVal - (m.totalValue || 0));
      }

      return {
        ...m,
        quantity: qty,
        netWeight: netWt,
        grossWeight: grossWt,
        tunch: resolvedTunch,
        goldFineWeight: resolvedFine,
        itemName: m.productName || (itemLot ? itemLot.itemName : (m.itemName || "Gold Item")),
        lotCode: m.barcode || m.sku || m.lot || (itemLot ? itemLot.lot : (m.productId || "")),
        openingQty,
        closingQty: runningQty,
        openingGrossWt,
        closingGrossWt: runningGrossWt,
        openingNetWt,
        closingNetWt: runningNetWt,
        closingVal: runningVal,
      };
    });

    res.json(ledger.reverse());
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/:id/ledger (Product Specific Ledger & Summary)
export const getProductStockLedger = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let item = await InventoryLot.findById(id).lean();
    if (!item) {
      item = await InventoryLot.findOne({ $or: [{ lot: id }, { sku: id }] }).lean();
    }
    if (!item) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const movements = await StockMovement.find({ productId: String(item._id) }).sort({ date: 1 }).lean();

    const summary = {
      openingQty: item.openingQuantity || 0,
      totalPurchased: movements.filter((m) => m.movementType === "PURCHASE").reduce((s, m) => s + m.quantityIn, 0),
      totalSold: movements.filter((m) => m.movementType === "SALE").reduce((s, m) => s + m.quantityOut, 0),
      salesReturn: movements.filter((m) => m.movementType === "SALE_RETURN").reduce((s, m) => s + m.quantityIn, 0),
      purchaseReturn: movements.filter((m) => m.movementType === "PURCHASE_RETURN").reduce((s, m) => s + m.quantityOut, 0),
      adjustments: movements.filter((m) => m.movementType.includes("ADJUSTMENT")).reduce((s, m) => s + (m.quantityIn - m.quantityOut), 0),
      transfers: movements.filter((m) => m.movementType.includes("TRANSFER")).reduce((s, m) => s + (m.quantityIn - m.quantityOut), 0),
      damaged: movements.filter((m) => m.movementType === "DAMAGE" || m.movementType === "LOST").reduce((s, m) => s + m.quantityOut, 0),
      currentQty: item.pieces || 0,
      availableQty: item.availableQuantity || 0,
      grossWeight: item.currentGrossWeight || item.grossWeight || 0,
      netWeight: item.currentNetWeight || item.weight || 0,
      stockValue: item.currentStockValue || 0,
    };

    res.json({ product: item, summary, movements });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/adjustment
export const createStockAdjustment = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await InventoryService.adjustStock(req.body);
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/transfer
export const createStockTransfer = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await InventoryService.transferStock(req.body);
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/transfers/:id/receive
export const receiveStockTransfer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const movement = await InventoryService.receiveTransfer(id, req.body.userName);
    res.json({ message: "Stock Transfer received successfully", movement });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/transfers
export const getStockTransfers = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = (req.query.tenantId as string) || "default-tenant";
    const transfers = await StockTransfer.find({ tenantId }).sort({ createdAt: -1 }).lean();
    res.json(transfers || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/valuation
export const getStockValuation = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = (req.query.tenantId as string) || "default-tenant";
    const items = await InventoryLot.find({ tenantId }).lean();

    const itemsValuation = items.map((item) => {
      const totalVal = (item.currentStockValue !== undefined && item.currentStockValue !== null && Number(item.currentStockValue) > 0)
        ? Number(item.currentStockValue)
        : (item.ratePerGram ? Math.round((item.currentNetWeight || item.weight || 0) * item.ratePerGram) : 0);
      const avgCost = (item.currentNetWeight || item.weight) && totalVal > 0 
        ? totalVal / (item.currentNetWeight || item.weight || 1) 
        : (item.ratePerGram || 0);

      return {
        _id: item._id,
        lot: item.lot,
        itemName: item.itemName,
        sku: item.sku,
        category: item.category,
        quantity: item.pieces || 0,
        grossWeight: item.currentGrossWeight || item.grossWeight || 0,
        netWeight: item.currentNetWeight || item.weight || 0,
        averageCost: avgCost,
        valuation: totalVal,
      };
    });

    const totalValuation = itemsValuation.reduce((s, i) => s + i.valuation, 0);
    const totalQuantity = itemsValuation.reduce((s, i) => s + i.quantity, 0);
    const totalNetWeight = itemsValuation.reduce((s, i) => s + i.netWeight, 0);

    res.json({ totalValuation, totalQuantity, totalNetWeight, items: itemsValuation });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/low-stock
export const getLowStockItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = (req.query.tenantId as string) || "default-tenant";
    const items = await InventoryLot.find({
      tenantId,
      $expr: { $lte: ["$pieces", "$reorderLevel"] },
    }).lean();
    res.json(items || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/dead-stock (> 90 days no sale)
export const getDeadStockItems = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = (req.query.tenantId as string) || "default-tenant";
    const daysParam = Number(req.query.days || 90);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysParam);

    const items = await InventoryLot.find({
      tenantId,
      pieces: { $gt: 0 },
      $or: [{ lastSaleDate: { $lte: cutoffDate } }, { lastSaleDate: { $exists: false } }],
    }).lean();

    const result = items.map((item: any) => {
      const lastDate = item.lastSaleDate || item.createdAt || new Date();
      const diffTime = Math.abs(Date.now() - new Date(lastDate).getTime());
      const daysUnsold = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return { ...item, daysUnsold };
    });

    res.json(result || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

const memoryLocations = [
  { locationId: "MAIN_VAULT", name: "HQ Vault", type: "Warehouse", isDefault: true },
  { locationId: "SHOWROOM_01", name: "Main Showroom", type: "Showroom" },
  { locationId: "GODOWN_01", name: "Central Godown", type: "Godown" },
];

export const getLocations = async (req: Request, res: Response): Promise<void> => {
  res.json(memoryLocations);
};

export const createLocation = async (req: Request, res: Response): Promise<void> => {
  const newLoc = {
    locationId: req.body.locationId || `LOC-${Date.now()}`,
    name: req.body.name || "New Location",
    type: req.body.type || "Warehouse",
    isDefault: false,
  };
  memoryLocations.push(newLoc);
  res.status(201).json(newLoc);
};

// POST /api/inventory/recalculate
export const recalculateInventory = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = (req.body.tenantId as string) || "default-tenant";
    const productId = req.body.productId;
    const result = await InventoryService.recalculateInventory(productId, tenantId);
    res.json({ message: "Inventory recalculated successfully", ...result });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/inventory/import (Bulk Opening Stock Import)
export const importOpeningStock = async (req: Request, res: Response): Promise<void> => {
  try {
    const items = req.body.items || [];
    const created: any[] = [];

    for (const itemData of items) {
      const lot = itemData.lot || `LOT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const sku = itemData.sku || lot;
      const barcode = itemData.barcode || lot;

      const newLot = await InventoryLot.create({
        ...itemData,
        lot,
        sku,
        barcode,
        pieces: Number(itemData.pieces !== undefined ? itemData.pieces : (itemData.openingQuantity || 0)),
        openingQuantity: Number(itemData.openingQuantity !== undefined ? itemData.openingQuantity : (itemData.pieces || 0)),
        grossWeight: Number(itemData.openingGrossWeight || itemData.grossWeight || 0),
        openingGrossWeight: Number(itemData.openingGrossWeight || itemData.grossWeight || 0),
        weight: Number(itemData.openingNetWeight || itemData.weight || 0),
        openingNetWeight: Number(itemData.openingNetWeight || itemData.weight || 0),
      });

      await InventoryService.recordMovement({
        productId: String(newLot._id),
        movementType: "OPENING",
        referenceType: "IMPORT",
        referenceId: lot,
        quantity: newLot.pieces,
        grossWeight: newLot.grossWeight,
        netWeight: newLot.weight,
        rate: newLot.ratePerGram || 0,
        remarks: "Bulk Opening Import",
      });

      created.push(newLot);
    }

    res.status(201).json({ message: `${created.length} products imported successfully`, created });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// GET /api/inventory/audit-log
export const getAuditLog = async (req: Request, res: Response): Promise<void> => {
  try {
    const logs = await AuditLog.find().sort({ timestamp: -1, createdAt: -1 }).limit(100).lean();
    res.json(logs || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// DELETE /api/inventory/movements/:id
export const deleteStockMovement = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const mov = await StockMovement.findByIdAndDelete(id);
    if (mov) {
      await UniversalLedgerEntry.deleteMany({
        $or: [
          { referenceId: String(mov._id) },
          { referenceId: mov.movementId },
          { referenceNumber: mov.movementId },
          { referenceId: mov.referenceId },
        ],
      });
    }
    res.json({ message: "Stock movement and linked ledger entries deleted successfully" });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};
