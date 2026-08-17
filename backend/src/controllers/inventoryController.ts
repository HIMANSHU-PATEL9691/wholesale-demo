import mongoose from "mongoose";
import { Request, Response } from "express";
import InventoryLot from "../models/InventoryLot";

export const getLots = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.json([]);
      return;
    }
    const lots = await InventoryLot.find().sort({ _id: -1 }).lean();
    res.json(lots || []);
  } catch (error) {
    console.error("[getLots Error]", error);
    res.json([]);
  }
};

export const createLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const lot = await InventoryLot.create(req.body);
    res.status(201).json(lot);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateLot = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await InventoryLot.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await InventoryLot.findOneAndUpdate(
        { $or: [{ _id: id }, { lot: id }] },
        req.body,
        { new: true }
      );
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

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
    res.json({ message: "Inventory lot deleted", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
