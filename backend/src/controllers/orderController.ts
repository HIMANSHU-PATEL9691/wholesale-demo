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

      if (payload.amount === undefined || payload.amount === null) payload.amount = calculatedAmount;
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

    // Resolve Payment Details & Settlement Status
    const billAmt = Number(payload.amount) || 0;
    const paidCash = Number(payload.paidAmount !== undefined ? payload.paidAmount : (payload.paymentDetails?.paidAmount ?? 0)) || 0;
    const pendingAmt = Math.max(0, billAmt - paidCash);
    const payMode = payload.paymentMode || payload.paymentDetails?.paymentMode || "CASH";
    const paymentStatus = paidCash >= billAmt && billAmt > 0 ? "PAID" : paidCash > 0 ? "PARTIAL" : "UNPAID";

    payload.paidAmount = paidCash;
    payload.pendingAmount = pendingAmt;
    payload.paymentStatus = paymentStatus;
    payload.paymentMode = payMode;
    payload.paymentDetails = {
      paidAmount: paidCash,
      paymentMode: payMode,
      paymentAccount: payload.paymentAccount || payload.paymentDetails?.paymentAccount || payMode,
      paymentRemarks: payload.paymentRemarks || payload.paymentDetails?.paymentRemarks || (paidCash >= billAmt ? "Full Payment Settlement" : paidCash > 0 ? "Partial Payment" : "Unpaid / Pending"),
    };

    const newOrder = new PurchaseOrder(payload);
    const saved = await newOrder.save();

    await syncPurchaseOrderStockAndSupplier(saved);
    await syncPurchaseOrderLedger(saved);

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
          currentStockValue: Number(item.total !== undefined && item.total !== null && Number(item.total) > 0 ? item.total : (saved.amount || rate * net)) || 0,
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
        lot.currentStockValue = Number(item.total !== undefined && item.total !== null && Number(item.total) > 0 ? item.total : (saved.amount || rate * net)) || 0;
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

      const itemTotalCost = Number(item.total !== undefined && item.total !== null && Number(item.total) > 0 ? item.total : (saved.amount || rate * net)) || 0;

      await InventoryService.recordMovement({
        productId: String(lot._id),
        movementType: "PURCHASE",
        referenceType: "PURCHASE",
        referenceId: saved.no,
        quantity: pcs,
        grossWeight: gr,
        netWeight: net,
        rate: rate,
        totalValue: itemTotalCost,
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

export const syncPurchaseOrderLedger = async (saved: any): Promise<void> => {
  try {
    const poNo = saved.no;
    if (!poNo || !saved.supplier) return;

    const paidCash = Number(saved.paidAmount !== undefined ? saved.paidAmount : (saved.paymentDetails?.paidAmount ?? 0)) || 0;
    const billAmt = Number(saved.amount) || 0;
    const fineGold = Number(saved.fineGoldWeight || saved.weight) || 0;
    const payMode = saved.paymentMode || saved.paymentDetails?.paymentMode || "CASH";

    // 1. Clear previous LedgerEntry and UniversalLedgerEntry for this purchase order
    await LedgerEntry.deleteMany({
      $or: [
        { voucher: poNo },
        { vno: poNo },
        { voucher: `PAY-${poNo}` },
        { voucher: `PAY-${saved.billNo}` },
        { referenceNo: poNo },
      ],
    });

    await UniversalLedgerEntry.deleteMany({
      $or: [
        { referenceNumber: poNo },
        { referenceNumber: `PAY-${poNo}` },
        { referenceId: String(saved._id) },
        { referenceId: poNo },
      ],
    });

    // 2. Record Purchase Inward in LedgerEntry (Cr for Supplier)
    await LedgerEntry.create({
      date: saved.date || new Date().toISOString().split("T")[0],
      voucher: poNo,
      vno: saved.billNo || poNo,
      party: saved.supplier,
      account: "Purchase Account",
      particulars: `Inward Purchase Bill #${saved.billNo || poNo} — ${saved.itemName || "Inward Jewellery Stock"}`,
      debit: 0,
      credit: billAmt,
      balance: billAmt,
      balanceType: "Dena Hai",
      voucherType: "Purchase",
      paymentMode: "Other",
      metalType: "Gold",
      grossWeight: saved.weight || 0,
      fineWeight: fineGold,
      goldDebit: 0,
      goldCredit: fineGold,
      goldBalance: fineGold,
      goldBalanceType: "Gold Dena",
      sourceType: "PURCHASE",
      sourceId: String(saved._id),
      notes: `Purchase Order #${poNo} from ${saved.supplier}`,
    });

    // 3. Record Payment Settlement in LedgerEntry (Dr for Supplier) if paidCash > 0
    if (paidCash > 0) {
      const settledFineGold = billAmt > 0 ? (paidCash / billAmt) * fineGold : 0;
      await LedgerEntry.create({
        date: saved.date || new Date().toISOString().split("T")[0],
        voucher: `PAY-${poNo}`,
        vno: poNo,
        party: saved.supplier,
        account: `${payMode} Account`,
        particulars: `Payment settlement (${payMode}) for Purchase Bill #${saved.billNo || poNo}`,
        debit: paidCash,
        credit: 0,
        balance: Math.max(0, billAmt - paidCash),
        balanceType: paidCash >= billAmt ? "Settled" : "Dena Hai",
        voucherType: "Payment",
        paymentMode: payMode === "BANK" ? "Bank" : payMode === "ONLINE" ? "UPI" : "Cash",
        metalType: "Cash",
        goldDebit: parseFloat(settledFineGold.toFixed(3)),
        goldCredit: 0,
        goldBalance: Math.max(0, parseFloat((fineGold - settledFineGold).toFixed(3))),
        goldBalanceType: paidCash >= billAmt ? "Gold Settled" : "Gold Dena",
        sourceType: "PAYMENT_SETTLEMENT",
        sourceId: String(saved._id),
        notes: `Paid ₹${paidCash} via ${payMode} for Purchase #${poNo}`,
      });
    }

    // 4. Record in UniversalLedgerEntry for centralized tracking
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
      debitAmount: 0,
      fineWeight: fineGold,
      inFineWeight: fineGold,
      performedBy: saved.createdBy || "System Admin",
      notes: `Purchase Order #${saved.no} created for ${saved.supplier}`,
      remarks: `Total: ₹${saved.amount || 0}, Metal Weight: ${saved.weight || 0}g`,
    });

    if (paidCash > 0) {
      const settledFineGold = billAmt > 0 ? (paidCash / billAmt) * fineGold : 0;
      await LedgerService.recordTransaction({
        tenantId: saved.tenantId || "default-tenant",
        module: "SUPPLIER",
        subModule: "PURCHASE_PAYMENT",
        transactionType: "PAYMENT",
        transactionDate: saved.date ? new Date(saved.date) : new Date(),
        referenceType: "PURCHASE_ORDER",
        referenceId: String(saved._id),
        referenceNumber: `PAY-${saved.no}`,
        partyType: "Supplier",
        partyId: saved.supplier,
        partyName: saved.supplier || "Supplier",
        totalAmount: paidCash,
        creditAmount: 0,
        debitAmount: paidCash,
        fineWeight: parseFloat(settledFineGold.toFixed(3)),
        outFineWeight: parseFloat(settledFineGold.toFixed(3)),
        performedBy: saved.createdBy || "System Admin",
        notes: `Payment settlement (${payMode}) for Purchase #${saved.no}`,
        remarks: `Paid ₹${paidCash} via ${payMode}`,
      });
    }

    // 5. Recalculate Supplier balance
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
  } catch (err) {
    console.error("[syncPurchaseOrderLedger Error]", err);
  }
};

export const updatePurchaseOrder = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const payload = { ...req.body };

    if (Array.isArray(payload.items) && payload.items.length > 0) {
      const calculatedAmount = payload.items.reduce((sum: number, item: any) => sum + (Number(item.total) || 0), 0);
      const calculatedQty = payload.items.reduce((sum: number, item: any) => sum + (Number(item.qty) || 0), 0);
      const calculatedGross = payload.items.reduce((sum: number, item: any) => sum + (Number(item.grossWeight || item.weight) || 0), 0);
      const totalGoldFine = payload.items.reduce((sum: number, item: any) => sum + (Number(item.goldFineWeight) || 0), 0);
      
      if (payload.amount === undefined || payload.amount === null) payload.amount = calculatedAmount;
      if (!payload.pieces) payload.pieces = calculatedQty;
      if (!payload.weight) payload.weight = calculatedGross;
      if (!payload.fineGoldWeight) payload.fineGoldWeight = totalGoldFine;
      if (!payload.itemName) payload.itemName = payload.items.map((i: any) => i.itemName).filter(Boolean).join(", ");
    }

    const billAmt = Number(payload.amount);
    if (!isNaN(billAmt)) {
      const paidCash = Number(payload.paidAmount !== undefined ? payload.paidAmount : (payload.paymentDetails?.paidAmount ?? 0)) || 0;
      const pendingAmt = Math.max(0, billAmt - paidCash);
      const payMode = payload.paymentMode || payload.paymentDetails?.paymentMode || "CASH";
      const paymentStatus = paidCash >= billAmt && billAmt > 0 ? "PAID" : paidCash > 0 ? "PARTIAL" : "UNPAID";

      payload.paidAmount = paidCash;
      payload.pendingAmount = pendingAmt;
      payload.paymentStatus = paymentStatus;
      payload.paymentMode = payMode;
      if (payload.paymentDetails) {
        payload.paymentDetails.paidAmount = paidCash;
        payload.paymentDetails.paymentMode = payMode;
      } else {
        payload.paymentDetails = {
          paidAmount: paidCash,
          paymentMode: payMode,
          paymentAccount: payload.paymentAccount || payMode,
          paymentRemarks: payload.paymentRemarks || (paidCash >= billAmt ? "Full Payment Settlement" : "Unpaid / Pending"),
        };
      }
    }

    let updated = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      updated = await PurchaseOrder.findByIdAndUpdate(id, payload, { new: true });
    }
    if (!updated) {
      updated = await PurchaseOrder.findOneAndUpdate({ no: id }, payload, { new: true });
    }
    if (updated) {
      await syncPurchaseOrderStockAndSupplier(updated);
      await syncPurchaseOrderLedger(updated);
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

      // 3. Delete Ledger Entries for this purchase voucher and linked payments
      const poRegex = new RegExp(poNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&"), "i");
      await LedgerEntry.deleteMany({
        $or: [
          { voucher: poNo },
          { vno: poNo },
          { voucher: `PAY-${poNo}` },
          { referenceNo: poNo },
          { sourceId: String(deleted._id) },
          { sourceId: poNo },
          { particulars: poRegex },
        ],
      });

      await UniversalLedgerEntry.deleteMany({
        $or: [
          { referenceId: String(deleted._id) },
          { referenceId: poNo },
          { referenceNumber: poNo },
          { referenceNumber: `PAY-${poNo}` },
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
          // Check if supplier has 0 remaining purchase orders
          const remainingPOs = await PurchaseOrder.find({
            $or: [
              { supplier: suppDoc.name },
              { "supplierDetails.name": suppDoc.name },
              { supplierId: String(suppDoc._id) },
            ],
          });

          if (remainingPOs.length === 0) {
            // Clean up orphan supplier payments if no purchase orders remain
            await LedgerEntry.deleteMany({
              $or: [
                { party: suppDoc.name },
                { partyId: String(suppDoc._id) },
                { account: suppDoc.name },
              ],
              voucherType: { $regex: /payment|settlement/i },
            });
            await UniversalLedgerEntry.deleteMany({
              $or: [
                { partyId: String(suppDoc._id) },
                { partyName: suppDoc.name },
              ],
            });
          }

          await recalculateSupplierTotals(suppDoc.name, String(suppDoc._id));
        }
      }
    }

    res.json({ message: "Purchase Order and inventory lots deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
