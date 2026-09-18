import { Request, Response } from "express";
import Customer from "../models/Customer";
import MetalRate from "../models/MetalRate";
import PurchaseOrder from "../models/PurchaseOrder";
import Invoice from "../models/Invoice";
import Notification from "../models/Notification";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import AuditLog from "../models/AuditLog";
import Karigar from "../models/Karigar";

const initialCustomers = [
  { code: "001", name: "Shree Krishna Jewellers", type: "Retailer", city: "Surat", credit: 5000000, outstanding: 0, group: "Gold A" },
  { code: "002", name: "Lakshmi Gold House", type: "Retailer", city: "Coimbatore", credit: 3500000, outstanding: 0, group: "Gold B" },
  { code: "003", name: "Zaveri Exports LLP", type: "Exporter", city: "Mumbai", credit: 12000000, outstanding: 0, group: "Platinum" },
  { code: "004", name: "Ratna Wholesale Co", type: "Wholesaler", city: "Jaipur", credit: 8000000, outstanding: 0, group: "Gold A" },
  { code: "005", name: "Anand Dealers", type: "Dealer", city: "Nagpur", credit: 2000000, outstanding: 0, group: "Silver" },
];

const initialMetalRates = [
  { metal: "Gold 24K", rate: 9842, unit: "per g", change: 0.82, updated: "10:31 AM", locked: false },
  { metal: "Gold 22K", rate: 9021, unit: "per g", change: 0.79, updated: "10:31 AM", locked: true },
  { metal: "Gold 18K", rate: 7382, unit: "per g", change: 0.74, updated: "10:31 AM", locked: false },
  { metal: "Silver 999", rate: 121.4, unit: "per g", change: -0.41, updated: "10:31 AM", locked: false },
  { metal: "Silver 925", rate: 112.3, unit: "per g", change: -0.38, updated: "10:31 AM", locked: false },
  { metal: "Platinum 950", rate: 3410, unit: "per g", change: 0.12, updated: "10:29 AM", locked: false },
];

const initialPurchaseOrders: any[] = [];
const initialInvoices: any[] = [];
const initialNotifications: any[] = [];
const initialInventoryLots: any[] = [];

export const seedDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    await Customer.deleteMany({});
    await MetalRate.deleteMany({});
    await PurchaseOrder.deleteMany({});
    await Invoice.deleteMany({});
    await Notification.deleteMany({});
    await InventoryLot.deleteMany({});
    await LedgerEntry.deleteMany({});
    await UniversalLedgerEntry.deleteMany({});
    await AuditLog.deleteMany({});

    await Customer.insertMany(initialCustomers);
    await MetalRate.insertMany(initialMetalRates);

    res.json({ message: "Successfully seeded master setup! Ledger is clean and waiting for user transactions." });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const clearDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    await Customer.deleteMany({});
    await MetalRate.deleteMany({});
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
