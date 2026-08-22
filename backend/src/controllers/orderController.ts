import { Request, Response } from "express";
import PurchaseOrder from "../models/PurchaseOrder";
import InventoryLot from "../models/InventoryLot";
import { InventoryService } from "../services/InventoryService";
import Customer from "../models/Customer";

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
      const supplierDoc = await Customer.findOne({
        $or: [{ name: saved.supplier }, { code: saved.supplier }],
      });

      if (supplierDoc) {
        if (!supplierDoc.runningBalance) {
          supplierDoc.runningBalance = { goldFine: 0, silverFine: 0, amount: 0 };
        }
        supplierDoc.runningBalance.goldFine = (supplierDoc.runningBalance.goldFine || 0) + netGoldFineChange;
        supplierDoc.runningBalance.silverFine = (supplierDoc.runningBalance.silverFine || 0) + netSilverFineChange;
        supplierDoc.runningBalance.amount = (supplierDoc.runningBalance.amount || 0) + netCashChange;
        supplierDoc.outstanding = supplierDoc.runningBalance.amount;
        supplierDoc.goldBalance = supplierDoc.runningBalance.goldFine;
        await supplierDoc.save();
      }
    }

    // Trigger Purchase Stock Movement if order is confirmed/received/approved
    const isConfirmed = saved.status === "Received" || saved.status === "Confirmed" || saved.status === "Delivered" || saved.status === "Approved";
    if (isConfirmed && (saved.itemName || (saved.items && saved.items.length > 0))) {
      const mainItemName = saved.itemName || (saved.items && saved.items[0]?.itemName) || "Inward Bullion Stock";
      
      // Find or create matching Inventory Lot
      let lot = await InventoryLot.findOne({
        $or: [{ itemName: mainItemName }, { lot: saved.no }],
      });

      if (!lot) {
        lot = await InventoryLot.create({
          lot: saved.no,
          sku: saved.no,
          barcode: saved.no,
          itemName: mainItemName,
          metal: saved.metal || "Gold",
          purity: saved.purity || "916 (22K)",
          grossWeight: saved.weight || 0,
          weight: saved.fineGoldWeight || saved.weight || 0,
          pieces: saved.pieces || 1,
          supplier: saved.supplier || "",
          ratePerGram: saved.rate || 0,
          currentStockValue: saved.amount || (saved.rate && saved.weight ? saved.rate * saved.weight : 0),
          status: "In Stock",
        });
      }

      await InventoryService.recordMovement({
        productId: String(lot._id),
        movementType: "PURCHASE",
        referenceType: "PURCHASE",
        referenceId: saved.no,
        quantity: saved.pieces || 1,
        grossWeight: saved.weight || 0,
        netWeight: saved.fineGoldWeight || saved.weight || 0,
        rate: saved.rate || 0,
        totalValue: saved.amount || (saved.rate && saved.weight ? saved.rate * saved.weight : 0),
        remarks: `${saved.series || "Purchase"} Order ${saved.no} confirmed from ${saved.supplier || "Supplier"}`,
      });
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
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
      // Reversal logic for cancelled purchase
      await InventoryService.reverseMovement("PURCHASE", deleted.no, "Purchase Order Cancelled");
    }

    res.json({ message: "Purchase Order deleted and stock reversed", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
