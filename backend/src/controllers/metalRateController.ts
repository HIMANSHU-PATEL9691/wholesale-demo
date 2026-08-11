import { Request, Response } from "express";
import MetalRate from "../models/MetalRate";

export const getMetalRates = async (req: Request, res: Response): Promise<void> => {
  try {
    const rates = await MetalRate.find().lean();
    res.json(rates);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const updateMetalRate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { metal, rate, locked } = req.body;
    const updated = await MetalRate.findOneAndUpdate(
      { metal },
      { rate, locked, updated: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) },
      { new: true, upsert: true }
    );
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};
