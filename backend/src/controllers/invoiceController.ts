import mongoose from "mongoose";
import { Request, Response } from "express";
import Invoice from "../models/Invoice";

export const getInvoices = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      res.json([]);
      return;
    }
    const invoices = await Invoice.find().sort({ _id: -1 }).lean();
    res.json(invoices || []);
  } catch (error) {
    console.error("[getInvoices Error]", error);
    res.json([]);
  }
};

export const createInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const newInvoice = new Invoice(req.body);
    const saved = await newInvoice.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await Invoice.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await Invoice.findOneAndUpdate({ no: id }, req.body, { new: true });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Invoice.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Invoice.findOneAndDelete({ no: id });
    }
    res.json({ message: "Invoice deleted", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
