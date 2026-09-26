import { Request, Response } from "express";

const memoryRates = [
  { metal: "Gold 24K", purity: 99.9, rate: 7250, locked: false, updated: "Just now" },
  { metal: "Gold 22K", purity: 91.6, rate: 6680, locked: false, updated: "Just now" },
  { metal: "Gold 18K", purity: 75.0, rate: 5460, locked: false, updated: "Just now" },
  { metal: "Silver 999", purity: 99.9, rate: 85, locked: false, updated: "Just now" },
];

export const getMetalRates = async (req: Request, res: Response): Promise<void> => {
  res.json(memoryRates);
};

export const updateMetalRate = async (req: Request, res: Response): Promise<void> => {
  const { metal, rate, locked } = req.body;
  const item = memoryRates.find((m) => m.metal === metal);
  if (item) {
    if (rate !== undefined) item.rate = rate;
    if (locked !== undefined) item.locked = locked;
    item.updated = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }
  res.json(item || { metal, rate, locked });
};

