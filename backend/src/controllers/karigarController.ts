import { Request, Response } from "express";
import Karigar from "../models/Karigar";

export const getKarigars = async (req: Request, res: Response): Promise<void> => {
  try {
    const karigars = await Karigar.find().sort({ createdAt: -1 }).lean();
    res.json(karigars);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const karigar = new Karigar(req.body);
    const saved = await karigar.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await Karigar.findByIdAndDelete(id);
    res.json({ message: "Karigar deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
