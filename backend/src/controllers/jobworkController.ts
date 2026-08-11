import { Request, Response } from "express";
import Jobwork from "../models/Jobwork";

export const getJobworks = async (req: Request, res: Response): Promise<void> => {
  try {
    const jobworks = await Jobwork.find().sort({ createdAt: -1 }).lean();
    res.json(jobworks);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body.jobNo) {
      const count = await Jobwork.countDocuments();
      req.body.jobNo = `JOB-${String(count + 1).padStart(3, "0")}`;
    }
    const newJobwork = new Jobwork(req.body);
    const saved = await newJobwork.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = String(id);
    let query: any = { _id: idStr };
    if (!idStr.match(/^[0-9a-fA-F]{24}$/)) {
      query = { jobNo: idStr };
    }
    const updated = await Jobwork.findOneAndUpdate(query, req.body, { new: true });
    if (!updated) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteJobwork = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = String(id);
    let query: any = { _id: idStr };
    if (!idStr.match(/^[0-9a-fA-F]{24}$/)) {
      query = { jobNo: idStr };
    }
    const deleted = await Jobwork.findOneAndDelete(query);
    if (!deleted) {
      res.status(404).json({ error: "Jobwork order not found" });
      return;
    }
    res.json({ message: "Jobwork deleted successfully", deleted });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};
