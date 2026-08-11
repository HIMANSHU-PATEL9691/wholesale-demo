import { Request, Response } from "express";
import Notification from "../models/Notification";

export const getNotifications = async (req: Request, res: Response): Promise<void> => {
  try {
    const items = await Notification.find().sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const newItem = new Notification(req.body);
    const saved = await newItem.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Notification.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Notification.findOneAndDelete({ title: id });
    }
    res.json({ message: "Notification deleted", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
