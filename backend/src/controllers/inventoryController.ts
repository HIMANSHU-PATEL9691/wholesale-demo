import mongoose from "mongoose";
import { Request, Response } from "express";
import InventoryLot from "../models/InventoryLot";
import StockMovement from "../models/StockMovement";
import StockLocation from "../models/StockLocation";
import StockTransfer from "../models/StockTransfer";
import StockAdjustment from "../models/StockAdjustment";
import InventoryAuditLog from "../models/InventoryAuditLog";
import Invoice from "../models/Invoice";
import { InventoryService } from "../services/InventoryService";

// GET /api/inventory (Current Stock Table & Filter)
export const getLots = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.json([]);
      return;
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
    res.json(lots || []);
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

    body.pieces = Number(body.pieces || body.openingQuantity || 1);
    body.openingQuantity = Number(body.openingQuantity || body.pieces || 1);
    body.grossWeight = Number(body.grossWeight || body.openingGrossWeight || 0);
    body.openingGrossWeight = Number(body.openingGrossWeight || body.grossWeight || 0);
    body.weight = Number(body.weight || body.openingNetWeight || 0);
    body.openingNetWeight = Number(body.openingNetWeight || body.weight || 0);
    body.currentGrossWeight = body.grossWeight;
    body.currentNetWeight = body.weight;
    body.availableQuantity = Math.max(0, body.pieces - (body.reservedQuantity || 0));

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
    if (body.pieces > 0 || body.weight > 0) {
      try {
        await InventoryService.recordMovement({
          tenantId: body.tenantId || "default-tenant",
          productId: String(lot._id),
          movementType: "OPENING",
          referenceType: "OPENING",
          referenceId: lot.lot,
          quantity: body.pieces,
          grossWeight: body.grossWeight,
          netWeight: body.weight,
          stoneWeight: body.stoneWeight || 0,
          rate: body.ratePerGram || 0,
          totalValue: body.openingValue || (body.ratePerGram ? body.ratePerGram * body.weight : 0),
          locationId: body.locationId || "MAIN_VAULT",
          locationName: body.warehouse || "Main HQ Vault",
          batchId: body.batchNumber || "",
          remarks: body.remark || "Opening Stock Entry",
        });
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
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await InventoryLot.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await InventoryLot.findOneAndUpdate(
        { $or: [{ _id: id }, { lot: id }, { sku: id }] },
        req.body,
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
      deleted = await InventoryLot.findOneAndDelete({ lot: id });
    }
    res.json({ message: "Inventory item deleted", deleted });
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

    // Clean up & filter out movements for deleted invoices
    const activeInvoices = await Invoice.find().select("no billNo").lean();
    const activeInvNumbers = new Set(
      activeInvoices.flatMap((i: any) => [i.no, i.billNo, String(i._id)]).filter(Boolean)
    );

    const movements = rawMovements.filter((m: any) => {
      // If movement reference is an invoice, ensure the invoice is currently active
      if (m.referenceType === "INVOICE" || m.referenceType === "CANCEL_INVOICE" || (m.referenceId && m.referenceId.startsWith("INV-"))) {
        return activeInvNumbers.has(m.referenceId);
      }
      return true;
    });

    // Calculate Chronological Running Balances
    let runningQty = 0;
    let runningGrossWt = 0;
    let runningNetWt = 0;
    let runningVal = 0;

    const ledger = movements.map((m) => {
      const inQty = m.quantityIn || 0;
      const outQty = m.quantityOut || 0;
      const inGrossWt = m.grossWeightIn || 0;
      const outGrossWt = m.grossWeightOut || 0;
      const inNetWt = m.netWeightIn || 0;
      const outNetWt = m.netWeightOut || 0;

      const openingQty = runningQty;
      const openingGrossWt = runningGrossWt;
      const openingNetWt = runningNetWt;

      runningQty += inQty - outQty;
      runningGrossWt += inGrossWt - outGrossWt;
      runningNetWt += inNetWt - outNetWt;

      if (["OPENING", "PURCHASE", "STOCK_IN", "SALE_RETURN", "ADJUSTMENT_IN", "FOUND"].includes(m.movementType)) {
        runningVal += m.totalValue || 0;
      } else {
        runningVal = Math.max(0, runningVal - (m.totalValue || 0));
      }

      return {
        ...m,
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
      const avgCost = item.ratePerGram || (item.currentStockValue && item.currentNetWeight ? item.currentStockValue / item.currentNetWeight : 0);
      const totalVal = item.currentStockValue || avgCost * (item.currentNetWeight || item.pieces || 0);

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

// GET /api/inventory/locations & POST /api/inventory/locations
export const getLocations = async (req: Request, res: Response): Promise<void> => {
  try {
    let locations = await StockLocation.find().lean();
    if (!locations || locations.length === 0) {
      const createdLocs = await StockLocation.create([
        { locationId: "MAIN_VAULT", name: "HQ Vault", type: "Warehouse", isDefault: true },
        { locationId: "SHOWROOM_01", name: "Main Showroom", type: "Showroom" },
        { locationId: "GODOWN_01", name: "Central Godown", type: "Godown" },
      ]);
      locations = createdLocs.map((l) => l.toObject()) as any;
    }
    res.json(locations);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createLocation = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body.locationId) req.body.locationId = `LOC-${Date.now()}`;
    const location = await StockLocation.create(req.body);
    res.status(201).json(location);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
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
        pieces: Number(itemData.openingQuantity || itemData.pieces || 1),
        openingQuantity: Number(itemData.openingQuantity || itemData.pieces || 1),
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
    const logs = await InventoryAuditLog.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json(logs || []);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
