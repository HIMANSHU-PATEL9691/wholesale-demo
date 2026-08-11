import { Request, Response } from "express";
import PurchaseOrder from "../models/PurchaseOrder";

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
    res.json({ message: "Purchase Order deleted", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
