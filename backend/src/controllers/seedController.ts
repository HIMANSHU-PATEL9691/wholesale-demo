import { Request, Response } from "express";
import Customer from "../models/Customer";
import MetalRate from "../models/MetalRate";
import PurchaseOrder from "../models/PurchaseOrder";
import Invoice from "../models/Invoice";
import Notification from "../models/Notification";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import Karigar from "../models/Karigar";

const initialCustomers = [
  { code: "001", name: "Shree Krishna Jewellers", type: "Retailer", city: "Surat", credit: 5000000, outstanding: 1840000, group: "Gold A" },
  { code: "002", name: "Lakshmi Gold House", type: "Retailer", city: "Coimbatore", credit: 3500000, outstanding: 920000, group: "Gold B" },
  { code: "003", name: "Zaveri Exports LLP", type: "Exporter", city: "Mumbai", credit: 12000000, outstanding: 6410000, group: "Platinum" },
  { code: "004", name: "Ratna Wholesale Co", type: "Wholesaler", city: "Jaipur", credit: 8000000, outstanding: 0, group: "Gold A" },
  { code: "005", name: "Anand Dealers", type: "Dealer", city: "Nagpur", credit: 2000000, outstanding: 412000, group: "Silver" },
];

const initialMetalRates = [
  { metal: "Gold 24K", rate: 9842, unit: "per g", change: 0.82, updated: "10:31 AM", locked: false },
  { metal: "Gold 22K", rate: 9021, unit: "per g", change: 0.79, updated: "10:31 AM", locked: true },
  { metal: "Gold 18K", rate: 7382, unit: "per g", change: 0.74, updated: "10:31 AM", locked: false },
  { metal: "Silver 999", rate: 121.4, unit: "per g", change: -0.41, updated: "10:31 AM", locked: false },
  { metal: "Silver 925", rate: 112.3, unit: "per g", change: -0.38, updated: "10:31 AM", locked: false },
  { metal: "Platinum 950", rate: 3410, unit: "per g", change: 0.12, updated: "10:29 AM", locked: false },
];

const initialPurchaseOrders = [
  { no: "PUR-001", date: "04 Aug 2026", supplier: "Kalyan Bullion Refinery", metal: "Pure Fine Gold 24K (999.9 Bar)", weight: 4200, fineGoldWeight: 4200, issuedWeight: 1200, remainingWeight: 3000, amount: 41328000, stage: "Received", status: "Approved" },
  { no: "PUR-002", date: "04 Aug 2026", supplier: "Surat Diamond Syndicate", metal: "Pure Fine Gold 24K (999.9 Bar)", weight: 500, fineGoldWeight: 500, issuedWeight: 150, remainingWeight: 350, amount: 4920000, stage: "Quality Check", status: "Approved" },
  { no: "PUR-003", date: "05 Aug 2026", supplier: "Rajhans Silver Works", metal: "Pure Fine Gold 24K (999.9 Bar)", weight: 2000, fineGoldWeight: 2000, issuedWeight: 0, remainingWeight: 2000, amount: 19680000, stage: "HQ Vault", status: "Pending" },
  { no: "PUR-004", date: "06 Aug 2026", supplier: "Meena Manufacturing", metal: "Pure Fine Gold 24K (999.9 Bar)", weight: 1000, fineGoldWeight: 1000, issuedWeight: 0, remainingWeight: 1000, amount: 9840000, stage: "Draft", status: "Draft" },
];

const initialInvoices = [
  { no: "INV-26-2201", type: "Wholesale Bill", date: "05 Aug 2026", party: "Shree Krishna Jewellers", taxable: 20992381, gst: 0, total: 20992381, ewb: "EWB-4412990", status: "Paid" },
  { no: "INV-26-2202", type: "Wholesale Bill", date: "05 Aug 2026", party: "Zaveri Exports LLP", taxable: 60000000, gst: 0, total: 60000000, ewb: "EWB-4413021", status: "Partially Paid" },
  { no: "INV-26-2203", type: "Proforma", date: "06 Aug 2026", party: "Lakshmi Gold House", taxable: 4820000, gst: 0, total: 4820000, ewb: "—", status: "Draft" },
  { no: "INV-26-2204", type: "Delivery Challan", date: "06 Aug 2026", party: "Anand Dealers", taxable: 5140000, gst: 0, total: 5140000, ewb: "EWB-4413088", status: "Unpaid" },
];

const initialNotifications: any[] = [];

const initialInventoryLots = [
  { lot: "LOT-G2026-0301", itemName: "Antique Bangles", metal: "Gold 22K", purity: "91.6% (22K)", tunch: 91.6, weight: 1240.5, grossWeight: 1285.0, lessWeight: 44.5, pieces: 48, warehouse: "HQ Vault (Rajkot)", supplier: "Kalyan Bullion Refinery", status: "In Vault", remark: "22K Kundan Work" },
  { lot: "LOT-G2026-0302", itemName: "Diamond Jewellery", metal: "Gold 18K", purity: "75.0% (18K)", tunch: 75.0, weight: 420.0, grossWeight: 445.0, lessWeight: 25.0, pieces: 14, warehouse: "Mumbai Transit Safe", supplier: "Surat Diamond Syndicate", status: "In Transit", remark: "VVS Diamonds" },
  { lot: "LOT-G2026-0303", itemName: "Silver Payal", metal: "Silver 925", purity: "92.5% (925)", tunch: 92.5, weight: 14800.0, grossWeight: 14800.0, lessWeight: 0, pieces: 220, warehouse: "Surat Showroom Safe", supplier: "Rajhans Silver Works", status: "In Vault", remark: "Plain Sterling 925" },
  { lot: "LOT-G2026-0304", itemName: "Nakshi Necklace", metal: "Gold 22K", purity: "91.6% (22K)", tunch: 91.6, weight: 860.2, grossWeight: 890.0, lessWeight: 29.8, pieces: 32, warehouse: "HQ Vault (Rajkot)", supplier: "Meena Manufacturing", status: "Reserved", remark: "Temple Jadau Design" },
];

const initialLedgerEntries = [
  { date: "04 Aug 2026", voucher: "RCP-26-0411", particulars: "Cash receipt — Shree Krishna Jewellers against INV-2201", debit: 20992381, credit: 0, balance: 20992381, voucherType: "Receipt Voucher" },
  { date: "04 Aug 2026", voucher: "PAY-26-0412", particulars: "Supplier payment — Kalyan Bullion Refinery (RTGS)", debit: 0, credit: 9840000, balance: -9840000, voucherType: "Payment Voucher" },
  { date: "05 Aug 2026", voucher: "JRN-26-0101", particulars: "Sundry Debtors Dr. To Sales Account — Zaveri Exports", debit: 61200000, credit: 0, balance: 61200000, voucherType: "Journal Voucher" },
  { date: "05 Aug 2026", voucher: "JRN-26-0102", particulars: "GST 3% on Zaveri Exports invoice INV-2202", debit: 0, credit: 1747573, balance: -1747573, voucherType: "Journal Voucher" },
  { date: "06 Aug 2026", voucher: "CTR-26-0051", particulars: "Bank Transfer — HDFC to ICICI working capital", debit: 5000000, credit: 5000000, balance: 0, voucherType: "Contra Voucher" },
];

export const seedDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    await Customer.deleteMany({});
    await MetalRate.deleteMany({});
    await PurchaseOrder.deleteMany({});
    await Invoice.deleteMany({});
    await Notification.deleteMany({});
    await InventoryLot.deleteMany({});
    await LedgerEntry.deleteMany({});

    await Customer.insertMany(initialCustomers);
    await MetalRate.insertMany(initialMetalRates);
    await PurchaseOrder.insertMany(initialPurchaseOrders);
    await Invoice.insertMany(initialInvoices);
    await Notification.insertMany(initialNotifications);
    await InventoryLot.insertMany(initialInventoryLots);
    await LedgerEntry.insertMany(initialLedgerEntries);

    res.json({ message: "Successfully seeded Aurum Wholesale Jewellery ERP MongoDB database!" });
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
    await Karigar.deleteMany({});
    res.json({ message: "All collections cleared successfully" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
