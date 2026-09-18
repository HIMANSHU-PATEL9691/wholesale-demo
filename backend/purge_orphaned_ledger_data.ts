import mongoose from "mongoose";
import dotenv from "dotenv";
import Invoice from "./src/models/Invoice";
import PurchaseOrder from "./src/models/PurchaseOrder";
import KarigarVoucher from "./src/models/KarigarVoucher";
import Customer from "./src/models/Customer";
import Supplier from "./src/models/Supplier";
import Karigar from "./src/models/Karigar";
import InventoryLot from "./src/models/InventoryLot";
import StockMovement from "./src/models/StockMovement";
import LedgerEntry from "./src/models/LedgerEntry";
import UniversalLedgerEntry from "./src/models/UniversalLedgerEntry";

dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://localhost:27017/jewellery_erp";

async function purgeOrphanedData() {
  try {
    console.log("Connecting to MongoDB Atlas...");
    await mongoose.connect(MONGO_URI);
    console.log("Connected successfully!");

    // 1. Fetch active domain reference keys
    const invoices = await Invoice.find().select("_id no billNo").lean();
    const pos = await PurchaseOrder.find().select("_id no poNo billNo").lean();
    const vouchers = await KarigarVoucher.find().select("_id billNo").lean();
    const customers = await Customer.find().select("_id name code").lean();
    const suppliers = await Supplier.find().select("_id name firmName code").lean();
    const karigars = await Karigar.find().select("_id name code").lean();
    const lots = await InventoryLot.find().select("_id lot sku barcode").lean();

    const activeInvoiceIds = new Set(invoices.map((i: any) => String(i._id)));
    const activeInvoiceNos = new Set(invoices.flatMap((i: any) => [i.no, i.billNo]).filter(Boolean));

    const activePOIds = new Set(pos.map((p: any) => String(p._id)));
    const activePONos = new Set(pos.flatMap((p: any) => [p.no, p.poNo, p.billNo]).filter(Boolean));

    const activeVoucherIds = new Set(vouchers.map((v: any) => String(v._id)));
    const activeVoucherNos = new Set(vouchers.map((v: any) => v.billNo).filter(Boolean));

    const activeLotIds = new Set(lots.map((l: any) => String(l._id)));
    const activeLotCodes = new Set(lots.flatMap((l: any) => [l.lot, l.sku, l.barcode]).filter(Boolean));

    const activePartyNames = new Set([
      ...customers.map((c: any) => c.name.trim().toLowerCase()),
      ...suppliers.flatMap((s: any) => [s.name, s.firmName].filter(Boolean).map((n: string) => n.trim().toLowerCase())),
      ...karigars.map((k: any) => k.name.trim().toLowerCase()),
    ]);

    console.log(`Active Database Records:
      - Invoices: ${invoices.length}
      - Purchase Orders: ${pos.length}
      - Karigar Vouchers: ${vouchers.length}
      - Customers: ${customers.length}
      - Suppliers: ${suppliers.length}
      - Karigars: ${karigars.length}
      - Inventory Lots: ${lots.length}
    `);

    // 2. Scan and Purge Orphaned Universal Ledger Entries
    const uEntries = await UniversalLedgerEntry.find().lean();
    let purgedUEntries = 0;

    for (const u of uEntries) {
      let isOrphan = false;

      const uModule = u.module as any;
      const uSubModule = u.subModule as any;
      const uRefType = u.referenceType as any;

      // Invoice linked
      if (uRefType === "INVOICE" || uModule === "INVOICE" || uSubModule === "TAX_INVOICE" || uModule === "CUSTOMER") {
        const idMatch = activeInvoiceIds.has(String(u.referenceId));
        const noMatch = activeInvoiceNos.has(u.referenceNumber) || activeInvoiceNos.has(u.referenceId);
        if (u.referenceId && !idMatch && !noMatch && (u.referenceId.startsWith("INV-") || u.referenceNumber?.startsWith("INV-"))) {
          isOrphan = true;
        }
      }

      // Purchase Order linked
      if (uRefType === "PURCHASE_ORDER" || uModule === "SUPPLIER" || uSubModule === "PURCHASE_ORDER") {
        const idMatch = activePOIds.has(String(u.referenceId));
        const noMatch = activePONos.has(u.referenceNumber) || activePONos.has(u.referenceId);
        if (u.referenceId && !idMatch && !noMatch && (u.referenceId.startsWith("PUR-") || u.referenceNumber?.startsWith("PUR-"))) {
          isOrphan = true;
        }
      }

      // Karigar Voucher linked
      if (uRefType === "KARIGAR_VOUCHER" || uModule === "KARIGAR") {
        const idMatch = activeVoucherIds.has(String(u.referenceId));
        const noMatch = activeVoucherNos.has(u.referenceNumber) || activeVoucherNos.has(u.referenceId);
        if (u.referenceId && !idMatch && !noMatch && (u.referenceId.includes("\\") || u.referenceNumber?.includes("\\"))) {
          isOrphan = true;
        }
      }


      if (isOrphan) {
        await UniversalLedgerEntry.deleteOne({ _id: u._id });
        purgedUEntries++;
      }
    }

    console.log(`Purged ${purgedUEntries} orphaned UniversalLedgerEntry documents.`);

    // 3. Scan and Purge Orphaned Traditional Ledger Entries
    const ledgerEntries = await LedgerEntry.find().lean();
    let purgedLedgerEntries = 0;

    for (const l of ledgerEntries) {
      let isOrphan = false;
      const vNo = l.voucher || l.vno || "";

      if (vNo.startsWith("INV-") || vNo.startsWith("SAL-")) {
        if (!activeInvoiceNos.has(vNo)) isOrphan = true;
      } else if (vNo.startsWith("PUR-")) {
        if (!activePONos.has(vNo)) isOrphan = true;
      } else if (vNo.startsWith("IVL\\") || vNo.startsWith("RVL\\")) {
        if (!activeVoucherNos.has(vNo)) isOrphan = true;
      }

      if (isOrphan) {
        await LedgerEntry.deleteOne({ _id: l._id });
        purgedLedgerEntries++;
      }
    }

    console.log(`Purged ${purgedLedgerEntries} orphaned LedgerEntry documents.`);

    // 4. Scan and Purge Orphaned Stock Movements
    const stockMovements = await StockMovement.find().lean();
    let purgedMovements = 0;

    for (const sm of stockMovements) {
      let isOrphan = false;

      if (sm.productId && String(sm.productId).match(/^[0-9a-fA-F]{24}$/) && !activeLotIds.has(String(sm.productId))) {
        isOrphan = true;
      } else if (sm.referenceType === "INVOICE" || (sm.referenceId && String(sm.referenceId).startsWith("INV-"))) {
        if (!activeInvoiceNos.has(sm.referenceId) && !activeInvoiceIds.has(sm.referenceId)) isOrphan = true;
      } else if (sm.referenceType === "PURCHASE" || (sm.referenceId && String(sm.referenceId).startsWith("PUR-"))) {
        if (!activePONos.has(sm.referenceId) && !activePOIds.has(sm.referenceId)) isOrphan = true;
      }

      if (isOrphan) {
        await StockMovement.deleteOne({ _id: sm._id });
        purgedMovements++;
      }
    }

    console.log(`Purged ${purgedMovements} orphaned StockMovement documents.`);

    console.log("Cleanup and physical deletion synchronization complete!");
    process.exit(0);
  } catch (error) {
    console.error("Purge Script Error:", error);
    process.exit(1);
  }
}

purgeOrphanedData();
