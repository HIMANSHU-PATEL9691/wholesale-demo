import { Request, Response } from "express";
import Customer from "../models/Customer";

export const getCustomers = async (req: Request, res: Response): Promise<void> => {
  try {
    const customersAsc = await Customer.find().sort({ createdAt: 1 });
    let index = 1;
    for (const c of customersAsc) {
      const desiredCode = String(index).padStart(3, "0");
      if (!c.code || c.code.includes("CUS") || c.code.length > 5 || c.code !== desiredCode) {
        c.code = desiredCode;
        await c.save();
      }
      index++;
    }

    const customers = await Customer.find().sort({ createdAt: -1 });
    res.json(customers);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const cleanName = (req.body.name || "").trim();
    const cleanPhone = (req.body.phone || "").trim().replace(/\D/g, "");

    // Duplicate check by Name (case-insensitive)
    if (cleanName) {
      const existingName = await Customer.findOne({
        name: { $regex: new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") }
      });
      if (existingName) {
        res.status(400).json({ error: `Customer with name "${existingName.name}" already exists!`, existing: existingName });
        return;
      }
    }

    // Duplicate check by Phone number
    if (cleanPhone && cleanPhone.length >= 10 && cleanPhone !== "—") {
      const allCusts = await Customer.find();
      const existingPhone = allCusts.find(
        (c) => c.phone && c.phone.replace(/\D/g, "").slice(-10) === cleanPhone.slice(-10)
      );
      if (existingPhone) {
        res.status(400).json({ error: `Customer with phone number "${existingPhone.phone}" already exists!`, existing: existingPhone });
        return;
      }
    }

    if (!req.body.code) {
      const allCusts = await Customer.find();
      let maxNum = 0;
      for (const c of allCusts) {
        if (c.code) {
          const match = String(c.code).match(/(\d+)/);
          if (match && match[1]) {
            const num = parseInt(match[1], 10);
            if (num < 1000 && num > maxNum) maxNum = num;
          }
        }
      }
      req.body.code = String(maxNum + 1).padStart(3, "0");
    }
    if (!req.body.type) req.body.type = "Wholesaler";
    if (!req.body.city) req.body.city = "Rajkot";
    if (!req.body.group) req.body.group = "Gold A";
    if (req.body.credit === undefined) req.body.credit = 5000000;
    if (req.body.outstanding === undefined) req.body.outstanding = 0;

    const newCustomer = new Customer(req.body);
    const saved = await newCustomer.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await Customer.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await Customer.findOneAndUpdate({ code: id }, req.body, { new: true });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Customer.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Customer.findOneAndDelete({ code: id });
    }
    res.json({ message: "Customer deleted", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
