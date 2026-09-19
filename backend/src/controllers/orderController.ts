import { Request, Response } from "express";
import PurchaseOrder from "../models/PurchaseOrder";
import InventoryLot from "../models/InventoryLot";
import { InventoryService } from "../services/InventoryService";
import Customer from "../models/Customer";
import Supplier from "../models/Supplier";
import StockMovement from "../models/StockMovement";
import LedgerEntry from "../models/LedgerEntry";
import { recalculateSupplierTotals } from "./supplierController";
import { LedgerService } from "../services/LedgerService";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";


// Purchase Orders
export const getPurchaseOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const orders = await PurchaseOrder.find().sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createPurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const payload = { ...req.body };
    if (!payload.no) {
      const count = await PurchaseOrder.countDocuments();
      payload.no = `PUR-${String(count + 1).padStart(3, "0")}`;
    }

    if (!payload.series) {
      payload.series = "PURCHASE M";
    }

    // Auto compute totals & fine weights from items array if provided
    let totalGoldFine = 0;
    let totalSilverFine = 0;
    if (Array.isArray(payload.items) && payload.items.length > 0) {
      const calculatedAmount = payload.items.reduce((sum: number, item: any) => sum + (Number(item.total) || 0), 0);
      const calculatedQty = payload.items.reduce((sum: number, item: any) => sum + (Number(item.qty) || 0), 0);
      const calculatedGross = payload.items.reduce((sum: number, item: any) => sum + (Number(item.grossWeight || item.weight) || 0), 0);
      
      totalGoldFine = payload.items.reduce((sum: number, item: any) => sum + (Number(item.goldFineWeight) || 0), 0);
      totalSilverFine = payload.items.reduce((sum: number, item: any) => sum + (Number(item.silverFineWeight) || 0), 0);

      if (!payload.amount) payload.amount = calculatedAmount;
      if (!payload.pieces) payload.pieces = calculatedQty;
      if (!payload.weight) payload.weight = calculatedGross;
      if (!payload.fineGoldWeight) payload.fineGoldWeight = totalGoldFine;
      if (!payload.itemName) payload.itemName = payload.items.map((i: any) => i.itemName).filter(Boolean).join(", ");
    }

    if (!payload.fineGoldWeight) {
      payload.fineGoldWeight = payload.weight || 0;
    }
    if (payload.remainingWeight === undefined) {
      payload.remainingWeight = payload.fineGoldWeight;
    }
    if (payload.issuedWeight === undefined) {
      payload.issuedWeight = 0;
    }

    const newOrder = new PurchaseOrder(payload);
    const saved = await newOrder.save();

    // Calculate Metal Paid & Gold Bhav Adjustments
    let metalPaidGoldFine = 0;
    let metalPaidSilverFine = 0;
    if (Array.isArray(saved.metalPaidDetails)) {
      saved.metalPaidDetails.forEach((m: any) => {
        if (m.metalType === "GOLD" || m.metalType === "Gold") {
          metalPaidGoldFine += Number(m.fineWeight) || 0;
        } else if (m.metalType === "SILVER" || m.metalType === "Silver") {
          metalPaidSilverFine += Number(m.fineWeight) || 0;
        }
      });
    }

    let goldBhavValue = 0;
    if (Array.isArray(saved.goldBhavDetails)) {
      saved.goldBhavDetails.forEach((b: any) => {
        goldBhavValue += Number(b.value) || 0;
      });
    }

    const netGoldFineChange = (totalGoldFine || saved.fineGoldWeight || 0) - metalPaidGoldFine;
    const netSilverFineChange = totalSilverFine - metalPaidSilverFine;
    const paidCash = Number(saved.paymentDetails?.paidAmount) || 0;
    const netCashChange = (saved.amount || 0) + goldBhavValue - paidCash;

    // Update Supplier Running Balance in Customer Database
    if (saved.supplier) {
      const cleanSupp = saved.supplier.trim();
      const suppDoc = await Supplier.findOne({
        $or: [
          { name: { $regex: new RegExp(`^${cleanSupp.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") } },
          { firmName: { $regex: new RegExp(`^${cleanSupp.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") } },
          { code: cleanSupp },
        ],
      });

      if (suppDoc) {
        await recalculateSupplierTotals(suppDoc.name, String(suppDoc._id));
      } else {
        const custDoc = await Customer.findOne({
          $or: [{ name: saved.supplier }, { code: saved.supplier }],
        });

        if (custDoc) {
          if (!custDoc.runningBalance) {
            custDoc.runningBalance = { goldFine: 0, silverFine: 0, amount: 0 };
          }
          custDoc.runningBalance.goldFine = (custDoc.runningBalance.goldFine || 0) + netGoldFineChange;
          custDoc.runningBalance.silverFine = (custDoc.runningBalance.silverFine || 0) + netSilverFineChange;
          custDoc.runningBalance.amount = (custDoc.runningBalance.amount || 0) + netCashChange;
          custDoc.outstanding = custDoc.runningBalance.amount;
          custDoc.goldBalance = custDoc.runningBalance.goldFine;
          await custDoc.save();
        }
      }
    }

    await syncPurchaseOrderStockAndSupplier(saved);

    // Record Supplier & Purchase Universal Ledger Entry
    try {
      await LedgerService.recordTransaction({
        tenantId: saved.tenantId || "default-tenant",
        module: "SUPPLIER",
        subModule: "PURCHASE_ORDER",
        transactionType: "PURCHASE",
        transactionDate: saved.date ? new Date(saved.date) : new Date(),
        referenceType: "PURCHASE_ORDER",
        referenceId: String(saved._id),
        referenceNumber: saved.no || "",
        partyType: "Supplier",
        partyId: saved.supplier,
        partyName: saved.supplier || "Supplier",
        totalAmount: saved.amount || 0,
        creditAmount: saved.amount || 0,
        debitAmount: paidCash,
        fineWeight: saved.fineGoldWeight || saved.weight || 0,
        inFineWeight: saved.fineGoldWeight || saved.weight || 0,
        performedBy: saved.createdBy || "System Admin",
        notes: `Purchase Order #${saved.no} created for ${saved.supplier}`,
        remarks: `Total: ₹${saved.amount || 0}, Metal Weight: ${saved.weight || 0}g`,
      });

      await LedgerService.logAudit({
        user: saved.createdBy || "System Admin",
        action: "PURCHASE",
        module: "PURCHASE",
        recordId: saved.no,
        recordTitle: `Purchase Order ${saved.no}`,
        newValue: saved,
      });
    } catch (uErr) {
      console.warn("[orderController Ledger Warning]", uErr);
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const syncPurchaseOrderStockAndSupplier = async (saved: any): Promise<void> => {
  const poNo = saved.no;
  if (!poNo) return;

  // 1. Delete previous stock movements for this purchase order
  await StockMovement.deleteMany({ referenceId: poNo });

  // 2. Trigger Purchase Stock Movement if order is confirmed/received/approved
  const isConfirmed =
    saved.status === "Received" ||
    saved.status === "Confirmed" ||
    saved.status === "Delivered" ||
    saved.status === "Approved";

  if (isConfirmed && (saved.itemName || (saved.items && saved.items.length > 0))) {
    const itemsList =
      Array.isArray(saved.items) && saved.items.length > 0
        ? saved.items
        : [
            {
              itemName: saved.itemName || "Inward Bullion Stock",
              stamp: saved.purity?.includes("24K") ? "24K" : "22K",
              grossWeight: saved.weight || 0,
              lessWeight: 0,
              netWeight: saved.weight || 0,
              tunch: saved.purity?.includes("24K") ? 99.9 : 91.6,
              wstg: 0,
              goldFineWeight: saved.fineGoldWeight || saved.weight || 0,
              silverFineWeight: 0,
              qty: saved.pieces || 1,
              rate: saved.rate || 0,
              total: saved.amount || 0,
            },
          ];

    for (let idx = 0; idx < itemsList.length; idx++) {
      const item: any = itemsList[idx];
      const itemLotCode =
        itemsList.length === 1 ? saved.no : `${saved.no}-${String(idx + 1).padStart(2, "0")}`;
      const gr = Number(item.grossWeight || item.weight || saved.weight) || 0;
      const less = Number(item.lessWeight) || 0;
      const net = Number(item.netWeight) || Math.max(0, gr - less);

      let tch =
        item.tunch !== undefined && item.tunch !== null && !isNaN(Number(item.tunch)) && Number(item.tunch) > 0
          ? Number(item.tunch)
          : item.stamp?.includes("24K") || item.itemName?.toLowerCase().includes("fine")
          ? 99.9
          : item.stamp?.includes("18K")
          ? 75.0
          : 91.6;

      const wstg = Number(item.wstg) || 0;
      const fineG =
        item.goldFineWeight !== undefined && item.goldFineWeight !== null
          ? Number(item.goldFineWeight)
          : (net * (tch + wstg)) / 100;
      const fineS = item.silverFineWeight !== undefined ? Number(item.silverFineWeight) : 0;
      const pcs = Number(item.qty || item.pieces) || 1;
      const rate = Number(item.rate) || Number(saved.rate) || 0;
      const lbrRate = Number(item.labourRate) || 0;
      const lbrOn = item.on || "Wt";

      let stampVal = item.stamp || (tch >= 99 ? "24K" : tch >= 91 ? "22K" : tch >= 75 ? "18K" : "14K");
      if (stampVal.includes("24K") || stampVal.includes("99")) stampVal = "24K";
      else if (stampVal.includes("22K") || stampVal.includes("91")) stampVal = "22K";
      else if (stampVal.includes("18K") || stampVal.includes("75")) stampVal = "18K";
      else if (stampVal.includes("14K") || stampVal.includes("58")) stampVal = "14K";
      else if (stampVal.includes("925")) stampVal = "925";

      const categoryVal =
        item.itemName?.toLowerCase().includes("fine") ||
        item.itemName?.toLowerCase().includes("bullion") ||
        stampVal === "24K"
          ? "Bullion"
          : "Gold Jewellery";

      let lot = await InventoryLot.findOne({
        $or: [{ lot: itemLotCode }, { lot: saved.no }],
      });

      if (!lot) {
        lot = await InventoryLot.create({
          lot: itemLotCode,
          sku: itemLotCode,
          barcode: itemLotCode,
          itemName: item.itemName || saved.itemName || "Inward Bullion Stock",
          category: categoryVal,
          metal: item.unit?.includes("Silver") ? "Silver" : "Gold",
          purity: stampVal,
          stamp: stampVal,
          tunch: tch,
          wstg: wstg,
          grossWeight: 0,
          weight: 0,
          currentGrossWeight: 0,
          currentNetWeight: 0,
          lessWeight: less,
          goldFineWeight: parseFloat(fineG.toFixed(3)),
          silverFineWeight: parseFloat(fineS.toFixed(3)),
          pieces: 0,
          openingQuantity: 0,
          openingGrossWeight: 0,
          openingNetWeight: 0,
          supplier: saved.supplier || "",
          ratePerGram: rate,
          labourRate: lbrRate,
          labourOn: lbrOn,
          currentStockValue: 0,
          openingValue: 0,
          status: "In Stock",
          warehouse: (saved as any).warehouse || (item as any).warehouse || "",
          remark: `Purchase Voucher #${saved.no} (${saved.date || ""})`,
        });
      } else {
        lot.itemName = item.itemName || lot.itemName;
        lot.category = categoryVal;
        lot.stamp = stampVal;
        lot.purity = stampVal;
        lot.tunch = tch;
        lot.wstg = wstg;
        lot.pieces = 0;
        lot.currentGrossWeight = 0;
        lot.currentNetWeight = 0;
        lot.grossWeight = 0;
        lot.weight = 0;
        lot.currentStockValue = 0;
        lot.openingQuantity = 0;
        lot.openingGrossWeight = 0;
        lot.openingNetWeight = 0;
        lot.openingValue = 0;
        lot.lessWeight = less;
        lot.goldFineWeight = parseFloat(fineG.toFixed(3));
        lot.silverFineWeight = parseFloat(fineS.toFixed(3));
        lot.ratePerGram = rate;
        lot.labourRate = lbrRate;
        lot.labourOn = lbrOn;
        lot.supplier = saved.supplier || lot.supplier;
        await lot.save();
      }

      await InventoryService.recordMovement({
        productId: String(lot._id),
        movementType: "PURCHASE",
        referenceType: "PURCHASE",
        referenceId: saved.no,
        quantity: pcs,
        grossWeight: gr,
        netWeight: net,
        rate: rate,
        totalValue: item.total || rate * net,
        remarks: `${saved.series || "Purchase"} Voucher ${saved.no} confirmed from ${saved.supplier || "Supplier"}`,
      });

      await InventoryService.recalculateInventory(String(lot._id));
    }
  }

  // Recalculate Supplier balance if supplier is set
  if (saved.supplier) {
    const cleanSupp = saved.supplier.trim();
    const suppDoc = await Supplier.findOne({
      $or: [
        { name: { $regex: new RegExp(`^${cleanSupp.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") } },
        { firmName: { $regex: new RegExp(`^${cleanSupp.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") } },
        { code: cleanSupp },
      ],
    });

    if (suppDoc) {
      await recalculateSupplierTotals(suppDoc.name, String(suppDoc._id));
    }
  }
};

export const updatePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await PurchaseOrder.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await PurchaseOrder.findOneAndUpdate({ no: id }, req.body, { new: true });
    }
    if (updated) {
      await syncPurchaseOrderStockAndSupplier(updated);
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const deletePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await PurchaseOrder.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await PurchaseOrder.findOneAndDelete({ no: id });
    }

    if (deleted) {
      const poNo = deleted.no;

      // 1. Delete associated Inventory Lots created by this purchase voucher
      const lotEscaped = poNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
      const lotRegex = new RegExp(`^${lotEscaped}`);
      await InventoryLot.deleteMany({
        $or: [
          { lot: poNo },
          { lot: lotRegex },
          { sku: poNo },
          { barcode: poNo },
          { remark: new RegExp(lotEscaped) },
        ],
      });

      // 2. Delete Stock Movements recorded for this purchase voucher
      await StockMovement.deleteMany({ referenceId: poNo });

      // 3. Delete Ledger Entries for this purchase voucher
      await LedgerEntry.deleteMany({
        $or: [{ voucher: poNo }, { vno: poNo }],
      });

      await UniversalLedgerEntry.deleteMany({
        $or: [
          { referenceId: String(deleted._id) },
          { referenceId: poNo },
          { referenceNumber: poNo },
        ],
      });


      // 4. Recalculate Supplier running balances if supplier is set
      if (deleted.supplier) {
        const cleanSupp = deleted.supplier.trim();
        const suppDoc = await Supplier.findOne({
          $or: [
            { name: { $regex: new RegExp(`^${cleanSupp.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") } },
            { firmName: { $regex: new RegExp(`^${cleanSupp.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") } },
            { code: cleanSupp },
          ],
        });

        if (suppDoc) {
          await recalculateSupplierTotals(suppDoc.name, String(suppDoc._id));
        }
      }
    }

    res.json({ message: "Purchase Order and inventory lots deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
