import { Request, Response } from "express";
import LedgerEntry from "../models/LedgerEntry";

export const getLedgerEntries = async (req: Request, res: Response): Promise<void> => {
  try {
    const entries = await LedgerEntry.find().sort({ createdAt: -1 }).lean();
    res.json(entries);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = { ...req.body };
    if (!data.voucher && data.vno) data.voucher = data.vno;
    if (!data.vno && data.voucher) data.vno = data.voucher;
    if (!data.party && data.account) data.party = data.account;
    if (!data.account && data.party) data.account = data.party;

    const entry = await LedgerEntry.create(data);
    res.status(201).json(entry);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteLedgerEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const deleted = await LedgerEntry.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Ledger entry not found" });
      return;
    }
    res.json({ message: "Ledger entry deleted", id: req.params.id });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
