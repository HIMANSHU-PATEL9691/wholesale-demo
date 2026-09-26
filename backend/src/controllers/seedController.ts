import { Request, Response } from "express";
import Customer from "../models/Customer";
import PurchaseOrder from "../models/PurchaseOrder";
import Invoice from "../models/Invoice";
import Notification from "../models/Notification";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import AuditLog from "../models/AuditLog";
import Karigar from "../models/Karigar";

const initialCustomers: any[] = [];
const initialPurchaseOrders: any[] = [];
const initialInvoices: any[] = [];
const initialNotifications: any[] = [];
const initialInventoryLots: any[] = [];

export const seedDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    await Customer.deleteMany({});
    await PurchaseOrder.deleteMany({});
    await Invoice.deleteMany({});
    await Notification.deleteMany({});
    await InventoryLot.deleteMany({});
    await LedgerEntry.deleteMany({});
    await UniversalLedgerEntry.deleteMany({});
    await AuditLog.deleteMany({});

    res.json({ message: "Successfully seeded master setup! Ledger is clean and waiting for user transactions." });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const clearDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    await Customer.deleteMany({});
    await PurchaseOrder.deleteMany({});
    await Invoice.deleteMany({});
    await Notification.deleteMany({});
    await InventoryLot.deleteMany({});
    await LedgerEntry.deleteMany({});
    await UniversalLedgerEntry.deleteMany({});
    await AuditLog.deleteMany({});
    await Karigar.deleteMany({});
    res.json({ message: "All collections and ledger entries cleared successfully" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
