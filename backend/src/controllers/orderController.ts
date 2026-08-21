import { Request, Response } from "express";
import PurchaseOrder from "../models/PurchaseOrder";
import InventoryLot from "../models/InventoryLot";
import { InventoryService } from "../services/InventoryService";

// Purchase Orders
export const getPurchaseOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const orders = await PurchaseOrder.find().sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createPurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const payload = { ...req.body };
    if (!payload.no) {
      const count = await PurchaseOrder.countDocuments();
      payload.no = `PUR-${String(count + 1).padStart(3, "0")}`;
    }
    if (!payload.fineGoldWeight) {
      payload.fineGoldWeight = payload.weight || 0;
    }
    if (payload.remainingWeight === undefined) {
      payload.remainingWeight = payload.fineGoldWeight;
    }
    if (payload.issuedWeight === undefined) {
      payload.issuedWeight = 0;
    }

    const newOrder = new PurchaseOrder(payload);
    const saved = await newOrder.save();

    // Trigger Purchase Stock Movement if order is confirmed/received
    const isConfirmed = saved.status === "Received" || saved.status === "Confirmed" || saved.status === "Delivered" || saved.status === "Approved";
    if (isConfirmed && saved.itemName) {
      // Find or create matching Inventory Lot
      let lot = await InventoryLot.findOne({
        $or: [{ itemName: saved.itemName }, { lot: saved.no }],
      });

      if (!lot) {
        lot = await InventoryLot.create({
          lot: saved.no,
          sku: saved.no,
          barcode: saved.no,
          itemName: saved.itemName || "Inward Bullion Stock",
          metal: saved.metal || "Gold",
          purity: saved.purity || "916 (22K)",
          grossWeight: saved.weight || 0,
          weight: saved.fineGoldWeight || saved.weight || 0,
          pieces: saved.pieces || 1,
          supplier: saved.supplier || "",
          ratePerGram: saved.rate || 0,
          currentStockValue: saved.amount || (saved.rate && saved.weight ? saved.rate * saved.weight : 0),
          status: "In Stock",
        });
      }

      await InventoryService.recordMovement({
        productId: String(lot._id),
        movementType: "PURCHASE",
        referenceType: "PURCHASE",
        referenceId: saved.no,
        quantity: saved.pieces || 1,
        grossWeight: saved.weight || 0,
        netWeight: saved.fineGoldWeight || saved.weight || 0,
        rate: saved.rate || 0,
        totalValue: saved.amount || (saved.rate && saved.weight ? saved.rate * saved.weight : 0),
        remarks: `Purchase Order ${saved.no} confirmed from ${saved.supplier || "Supplier"}`,
      });
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updatePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await PurchaseOrder.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await PurchaseOrder.findOneAndUpdate({ no: id }, req.body, { new: true });
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const deletePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await PurchaseOrder.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await PurchaseOrder.findOneAndDelete({ no: id });
    }

    if (deleted) {
      // Reversal logic for cancelled purchase
      await InventoryService.reverseMovement("PURCHASE", deleted.no, "Purchase Order Cancelled");
    }

    res.json({ message: "Purchase Order deleted and stock reversed", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
