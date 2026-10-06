import mongoose from "mongoose";
import { Request, Response } from "express";
import Invoice from "../models/Invoice";
import InventoryLot from "../models/InventoryLot";
import LedgerEntry from "../models/LedgerEntry";
import Customer from "../models/Customer";
import StockMovement from "../models/StockMovement";
import AuditLog from "../models/AuditLog";
import { InventoryService } from "../services/InventoryService";
import { LedgerService } from "../services/LedgerService";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";
import { CustomerLedgerPostingService } from "../services/CustomerLedgerPostingService";
import { recalculateCustomerTotals, syncCustomerInvoices } from "./customerController";
import { ensureDBConnected } from "../config/db";


export const getInvoices = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await ensureDBConnected();
    }
    const invoices = await Invoice.find().sort({ _id: -1 }).lean();

    // Self-healing check: if any customer has unpaid bills, pure-metal bills (total 0), or unrated items, re-sync their party
    const partiesToSync = new Set<string>();
    for (const inv of invoices) {
      const party = (inv.party || inv.partyName || "").trim();
      if (party) {
        const directPaid = (Number(inv.cashAmount) || 0) + (Number(inv.onlineAmount) || 0) + (Number(inv.oldGold) || 0);
        const invTotal = Number(inv.total || 0);
        const hasUnratedItems = Array.isArray(inv.items) && inv.items.some((it: any) => !it.rate || Number(it.rate) === 0);

        // If pure metal invoice (total 0), unrated items, or direct payment was less than total, sync against ledger
        if (invTotal === 0 || hasUnratedItems || (invTotal > 0 && directPaid < invTotal && Number(inv.balanceDue || 0) === 0)) {
          partiesToSync.add(party);
        }
      }
    }

    if (partiesToSync.size > 0) {
      for (const p of partiesToSync) {
        await CustomerLedgerPostingService.syncCustomerInvoices(p);
      }
      const refreshedInvoices = await Invoice.find().sort({ _id: -1 }).lean();
      res.json(refreshedInvoices || []);
      return;
    }

    res.json(invoices || []);
  } catch (error) {
    console.error("[getInvoices Error]", error);
    res.json([]);
  }
};

export const createInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const partyName = (req.body.party || req.body.partyName || "").trim();
    let custDoc = null;
    if (partyName) {
      custDoc = await Customer.findOne({ name: new RegExp(`^${partyName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") });
    }

    // Calculate Net Gold Fine & Cash Changes for Customer Khata
    let netGoldFineChange = 0;
    let netSilverFineChange = 0;
    if (req.body.items && Array.isArray(req.body.items)) {
      for (const item of req.body.items) {
        const tch = Number(item.touch ?? item.tunch ?? 91.6);
        const wst = Number(item.wstg ?? item.wastage ?? 0);
        const nw = Number(item.netWt ?? item.netWeight ?? 0);
        const fine = Number(item.fineGold ?? item.fine ?? (nw * (tch + wst)) / 100);
        const isSilver = (item.unit || "").toLowerCase().includes("silv") || (item.itemName || item.description || "").toLowerCase().includes("silver");
        if (isSilver) {
          netSilverFineChange += fine;
        } else {
          netGoldFineChange += fine;
        }
      }
    }
    netGoldFineChange = Math.round(netGoldFineChange * 1000) / 1000;
    netSilverFineChange = Math.round(netSilverFineChange * 1000) / 1000;

    // Populate customerSnapshot
    const incomingSnap = req.body.customerSnapshot || {};
    const customerSnapshot = {
      name: partyName || custDoc?.name || incomingSnap.name || "",
      code: custDoc?.code || custDoc?.acNo || incomingSnap.code || "",
      mobile: custDoc?.mobile || custDoc?.phone || incomingSnap.mobile || req.body.phone || "",
      phone: custDoc?.phone || custDoc?.mobile || incomingSnap.phone || req.body.phone || "",
      address: custDoc?.address || incomingSnap.address || req.body.address || "",
      city: custDoc?.city || incomingSnap.city || (req.body.address ? req.body.address.split(",")[0]?.trim() : "") || "",
      state: custDoc?.state || incomingSnap.state || "Gujarat",
      gstin: custDoc?.gstin || incomingSnap.gstin || "",
      pan: custDoc?.pan || incomingSnap.pan || "",
      email: custDoc?.email || incomingSnap.email || "",
      group: custDoc?.group || incomingSnap.group || "CUSTOMER",
      type: custDoc?.type || incomingSnap.type || "Wholesaler",
      openingBalance: custDoc?.openingBalance || incomingSnap.openingBalance,
    };
    req.body.customerSnapshot = customerSnapshot;

    // Calculate customerBalanceSnapshot
    const prevGold = req.body.customerBalanceSnapshot?.previousGold !== undefined
      ? Number(req.body.customerBalanceSnapshot.previousGold)
      : Number(custDoc?.goldBalance ?? custDoc?.runningBalance?.goldFine ?? 0);
    const prevSilver = req.body.customerBalanceSnapshot?.previousSilver !== undefined
      ? Number(req.body.customerBalanceSnapshot.previousSilver)
      : Number(custDoc?.silverBalance ?? custDoc?.runningBalance?.silverFine ?? 0);
    const prevCash = req.body.customerBalanceSnapshot?.previousCash !== undefined
      ? Number(req.body.customerBalanceSnapshot.previousCash)
      : Number(custDoc?.outstanding ?? custDoc?.runningBalance?.amount ?? 0);

    const isPureMetal = Number(req.body.total || 0) === 0;
    let goldRcptFine = 0;
    let silverRcptFine = 0;
    if (Array.isArray(req.body.metalReceipts)) {
      for (const mr of req.body.metalReceipts) {
        const f = Number(mr.fineWeight || mr.fineGold || mr.fine || 0);
        const isSilv = String(mr.metalType || mr.item || "").toLowerCase().includes("silv");
        if (isSilv) silverRcptFine += f;
        else goldRcptFine += f;
      }
    }
    goldRcptFine = Math.round(goldRcptFine * 1000) / 1000;
    silverRcptFine = Math.round(silverRcptFine * 1000) / 1000;

    req.body.customerBalanceSnapshot = {
      previousGold: prevGold,
      previousSilver: prevSilver,
      previousCash: prevCash,
      currentInvoiceGold: netGoldFineChange,
      currentInvoiceSilver: netSilverFineChange,
      currentInvoiceCash: Number(req.body.total || 0),
      goldReceived: goldRcptFine,
      silverReceived: silverRcptFine,
      cashReceived: Number(req.body.cashAmount || 0) + Number(req.body.onlineAmount || 0),
      closingGold: Math.round((prevGold + netGoldFineChange - goldRcptFine) * 1000) / 1000,
      closingSilver: Math.round((prevSilver + netSilverFineChange - silverRcptFine) * 1000) / 1000,
      closingCash: Math.round((prevCash + (isPureMetal ? 0 : (Number(req.body.total || 0) - (Number(req.body.cashAmount || 0) + Number(req.body.onlineAmount || 0))))) * 100) / 100,
    };

    const newInvoice = new Invoice(req.body);
    const saved = await newInvoice.save();
    const invNo = saved.no || saved.billNo || String(saved._id);

    const netCashChange = (saved.total || 0) - (saved.cashAmount || 0) - (saved.onlineAmount || 0);

    // Post Sale Invoice into Customer Ledger
    if (partyName) {
      try {
        await CustomerLedgerPostingService.postSaleInvoice(saved);
        await recalculateCustomerTotals(partyName);
      } catch (lErr) {
        console.warn("[CustomerLedgerPostingService Warning]", lErr);
      }
    }

    // Auto-deduct inventory & record SALE Stock Movement
    if (saved && saved.items && Array.isArray(saved.items)) {
      for (const item of saved.items) {
        if ((item.type || "S") !== "S") continue;
        const itemPcs = Number(item.pieces !== undefined && item.pieces !== null ? item.pieces : ((item as any).pc ?? (item as any).quantity ?? 1));
        const itemGross = Number(item.grossWeight ?? item.grossWt ?? item.netWt ?? 0);
        const itemNet = Number(item.netWt ?? 0);
        const queryId = item.lotId || item.lot || "";
        const queryName = (item.itemName || item.description || "").trim().toLowerCase();

        let lot = null;
        if (queryId) {
          if (queryId.match(/^[0-9a-fA-F]{24}$/)) {
            lot = await InventoryLot.findById(queryId);
          }
          if (!lot) {
            lot = await InventoryLot.findOne({ $or: [{ lot: queryId }, { sku: queryId }, { barcode: queryId }] });
          }
        }
        if (!lot && queryName) {
          lot = await InventoryLot.findOne({
            $or: [
              { itemName: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              { metal: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              { lot: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
            ],
          });
        }

        if (lot) {
          await InventoryService.recordMovement({
            productId: String(lot._id),
            movementType: "SALE",
            referenceType: "INVOICE",
            referenceId: invNo,
            quantity: itemPcs,
            grossWeight: itemGross,
            netWeight: itemNet,
            rate: item.rate || lot.ratePerGram || 0,
            totalValue: item.amount || (item.rate && itemNet ? item.rate * itemNet : 0),
            remarks: `Sales Invoice ${invNo} to ${saved.party || saved.partyName || "Customer"}`,
            allowNegativeStock: true,
          });
        }
      }
    }

    // Record Customer & Sales Universal Ledger Entry
    try {
      await LedgerService.recordTransaction({
        tenantId: saved.tenantId || "default-tenant",
        module: "CUSTOMER",
        subModule: "SALES_INVOICE",
        transactionType: "SALE",
        transactionDate: saved.date ? new Date(saved.date) : new Date(),
        referenceType: "INVOICE",
        referenceId: String(saved._id),
        referenceNumber: invNo,
        partyType: "Customer",
        partyId: partyName,
        partyName: partyName || "Walk-in Customer",
        totalAmount: saved.total || 0,
        debitAmount: saved.total || 0,
        creditAmount: (saved.cashAmount || 0) + (saved.onlineAmount || 0),
        fineWeight: netGoldFineChange,
        outFineWeight: netGoldFineChange,
        performedBy: saved.createdBy || "System Admin",
        notes: `Invoice #${invNo} created for ${partyName}`,
        remarks: `Total: ₹${saved.total || 0}, Paid: ₹${(saved.cashAmount || 0) + (saved.onlineAmount || 0)}`,
      });

      await LedgerService.logAudit({
        user: saved.createdBy || "System Admin",
        action: "SALE",
        module: "SALES",
        recordId: invNo,
        recordTitle: `Sales Invoice ${invNo}`,
        newValue: saved,
      });
    } catch (uErr) {
      console.warn("[invoiceController Ledger Warning]", uErr);
    }

    const refreshedSaved = await Invoice.findById(saved._id).lean();
    res.status(201).json(refreshedSaved || saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    let oldInvoice = null;
    if (isObjectId) {
      oldInvoice = await Invoice.findById(id);
    }
    if (!oldInvoice) {
      oldInvoice = await Invoice.findOne({ $or: [{ no: id }, { billNo: id }] });
    }

    const partyName = (req.body.party || req.body.partyName || oldInvoice?.party || oldInvoice?.partyName || "").trim();
    let custDoc = null;
    if (partyName) {
      custDoc = await Customer.findOne({ name: new RegExp(`^${partyName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i") });
    }

    // Preserve / enrich customerSnapshot
    const incomingSnap = req.body.customerSnapshot || oldInvoice?.customerSnapshot || {};
    const customerSnapshot = {
      name: partyName || custDoc?.name || incomingSnap.name || "",
      code: custDoc?.code || custDoc?.acNo || incomingSnap.code || "",
      mobile: custDoc?.mobile || custDoc?.phone || incomingSnap.mobile || req.body.phone || oldInvoice?.phone || "",
      phone: custDoc?.phone || custDoc?.mobile || incomingSnap.phone || req.body.phone || oldInvoice?.phone || "",
      address: custDoc?.address || incomingSnap.address || req.body.address || oldInvoice?.address || "",
      city: custDoc?.city || incomingSnap.city || (req.body.address ? req.body.address.split(",")[0]?.trim() : "") || "",
      state: custDoc?.state || incomingSnap.state || "Gujarat",
      gstin: custDoc?.gstin || incomingSnap.gstin || "",
      pan: custDoc?.pan || incomingSnap.pan || "",
      email: custDoc?.email || incomingSnap.email || "",
      group: custDoc?.group || incomingSnap.group || "CUSTOMER",
      type: custDoc?.type || incomingSnap.type || "Wholesaler",
      openingBalance: custDoc?.openingBalance || incomingSnap.openingBalance,
    };
    req.body.customerSnapshot = customerSnapshot;

    // Calculate Net Gold Fine changes
    let netGoldFineChange = 0;
    let netSilverFineChange = 0;
    if (req.body.items && Array.isArray(req.body.items)) {
      for (const item of req.body.items) {
        const tch = Number(item.touch ?? item.tunch ?? 91.6);
        const wst = Number(item.wstg ?? item.wastage ?? 0);
        const nw = Number(item.netWt ?? item.netWeight ?? 0);
        const fine = Number(item.fineGold ?? item.fine ?? (nw * (tch + wst)) / 100);
        const isSilver = (item.unit || "").toLowerCase().includes("silv") || (item.itemName || item.description || "").toLowerCase().includes("silver");
        if (isSilver) {
          netSilverFineChange += fine;
        } else {
          netGoldFineChange += fine;
        }
      }
    }
    netGoldFineChange = Math.round(netGoldFineChange * 1000) / 1000;
    netSilverFineChange = Math.round(netSilverFineChange * 1000) / 1000;

    let goldRcptFine = 0;
    let silverRcptFine = 0;
    if (Array.isArray(req.body.metalReceipts)) {
      for (const mr of req.body.metalReceipts) {
        const f = Number(mr.fineWeight || mr.fineGold || mr.fine || 0);
        const isSilv = String(mr.metalType || mr.item || "").toLowerCase().includes("silv");
        if (isSilv) silverRcptFine += f;
        else goldRcptFine += f;
      }
    }
    goldRcptFine = Math.round(goldRcptFine * 1000) / 1000;
    silverRcptFine = Math.round(silverRcptFine * 1000) / 1000;

    const prevGold = req.body.customerBalanceSnapshot?.previousGold !== undefined
      ? Number(req.body.customerBalanceSnapshot.previousGold)
      : (oldInvoice?.customerBalanceSnapshot?.previousGold !== undefined ? Number(oldInvoice.customerBalanceSnapshot.previousGold) : Number(custDoc?.goldBalance ?? 0));
    const prevSilver = req.body.customerBalanceSnapshot?.previousSilver !== undefined
      ? Number(req.body.customerBalanceSnapshot.previousSilver)
      : (oldInvoice?.customerBalanceSnapshot?.previousSilver !== undefined ? Number(oldInvoice.customerBalanceSnapshot.previousSilver) : Number(custDoc?.silverBalance ?? 0));
    const prevCash = req.body.customerBalanceSnapshot?.previousCash !== undefined
      ? Number(req.body.customerBalanceSnapshot.previousCash)
      : (oldInvoice?.customerBalanceSnapshot?.previousCash !== undefined ? Number(oldInvoice.customerBalanceSnapshot.previousCash) : Number(custDoc?.outstanding ?? 0));

    const isPureMetal = Number(req.body.total || 0) === 0;

    req.body.customerBalanceSnapshot = {
      previousGold: prevGold,
      previousSilver: prevSilver,
      previousCash: prevCash,
      currentInvoiceGold: netGoldFineChange,
      currentInvoiceSilver: netSilverFineChange,
      currentInvoiceCash: Number(req.body.total || 0),
      goldReceived: goldRcptFine,
      silverReceived: silverRcptFine,
      cashReceived: Number(req.body.cashAmount || 0) + Number(req.body.onlineAmount || 0),
      closingGold: Math.round((prevGold + netGoldFineChange - goldRcptFine) * 1000) / 1000,
      closingSilver: Math.round((prevSilver + netSilverFineChange - silverRcptFine) * 1000) / 1000,
      closingCash: Math.round((prevCash + (isPureMetal ? 0 : (Number(req.body.total || 0) - (Number(req.body.cashAmount || 0) + Number(req.body.onlineAmount || 0))))) * 100) / 100,
    };

    let updated = null;
    if (isObjectId) {
      updated = await Invoice.findByIdAndUpdate(id, req.body, { new: true });
    }
    if (!updated) {
      updated = await Invoice.findOneAndUpdate(
        { $or: [{ no: id }, { billNo: id }] },
        req.body,
        { new: true }
      );
    }

    // If items were updated, restore old items and deduct new items
    if (oldInvoice && updated && req.body.items) {
      const invNo = updated.no || updated.billNo || id;

      // Restore old items
      if (oldInvoice.items && Array.isArray(oldInvoice.items)) {
        for (const prevItem of oldInvoice.items) {
          if ((prevItem.type || "S") !== "S") continue;
          const pPcs = Number(prevItem.pieces !== undefined && prevItem.pieces !== null ? prevItem.pieces : ((prevItem as any).pc ?? (prevItem as any).quantity ?? 1));
          const pGross = Number(prevItem.grossWeight ?? prevItem.grossWt ?? prevItem.netWt ?? 0);
          const pNet = Number(prevItem.netWt ?? 0);
          const qId = prevItem.lotId || prevItem.lot || "";
          const qName = (prevItem.itemName || prevItem.description || "").trim().toLowerCase();

          let lot = null;
          if (qId && qId.match(/^[0-9a-fA-F]{24}$/)) lot = await InventoryLot.findById(qId);
          if (!lot && qId) lot = await InventoryLot.findOne({ $or: [{ lot: qId }, { sku: qId }] });
          if (!lot && qName) {
            lot = await InventoryLot.findOne({
              $or: [
                { itemName: { $regex: new RegExp(`^${qName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
                { metal: { $regex: new RegExp(`^${qName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              ],
            });
          }
          if (lot) {
            const lotRate = Number(lot.ratePerGram) || 0;
            await InventoryService.recordMovement({
              productId: String(lot._id),
              movementType: "SALE_RETURN",
              referenceType: "INVOICE_EDIT",
              referenceId: invNo,
              quantity: pPcs,
              grossWeight: pGross,
              netWeight: pNet,
              rate: lotRate,
              totalValue: lotRate > 0 ? Math.round(pNet * lotRate) : 0,
              remarks: `Invoice #${invNo} edit reversal - Re-stocked items`,
              allowNegativeStock: true,
            });
          }
        }
      }

      // Deduct new items
      if (updated.items && Array.isArray(updated.items)) {
        for (const newItem of updated.items) {
          if ((newItem.type || "S") !== "S") continue;
          const nPcs = Number(newItem.pieces !== undefined && newItem.pieces !== null ? newItem.pieces : ((newItem as any).pc ?? (newItem as any).quantity ?? 1));
          const nGross = Number(newItem.grossWeight ?? newItem.grossWt ?? newItem.netWt ?? 0);
          const nNet = Number(newItem.netWt ?? 0);
          const qId = newItem.lotId || newItem.lot || "";
          const qName = (newItem.itemName || newItem.description || "").trim().toLowerCase();

          let lot = null;
          if (qId && qId.match(/^[0-9a-fA-F]{24}$/)) lot = await InventoryLot.findById(qId);
          if (!lot && qId) lot = await InventoryLot.findOne({ $or: [{ lot: qId }, { sku: qId }] });
          if (!lot && qName) {
            lot = await InventoryLot.findOne({
              $or: [
                { itemName: { $regex: new RegExp(`^${qName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
                { metal: { $regex: new RegExp(`^${qName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              ],
            });
          }
          if (lot) {
            await InventoryService.recordMovement({
              productId: String(lot._id),
              movementType: "SALE",
              referenceType: "INVOICE",
              referenceId: invNo,
              quantity: nPcs,
              grossWeight: nGross,
              netWeight: nNet,
              rate: newItem.rate || lot.ratePerGram || 0,
              totalValue: newItem.amount || (newItem.rate && nNet ? newItem.rate * nNet : 0),
              remarks: `Sales Invoice #${invNo} updated for ${updated.party || updated.partyName || "Customer"}`,
              allowNegativeStock: true,
            });
          }
        }
      }
    }

    const finalParty = updated?.party || updated?.partyName;
    if (finalParty && updated) {
      try {
        await CustomerLedgerPostingService.postSaleInvoice(updated);
      } catch (postErr) {
        console.warn("[updateInvoice CustomerLedgerPostingService warning]", postErr);
      }
      await recalculateCustomerTotals(finalParty);
    }

    const refreshedUpdated = await Invoice.findById(updated?._id || id).lean();
    res.json(refreshedUpdated || updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await Invoice.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await Invoice.findOneAndDelete({ $or: [{ no: id }, { billNo: id }] });
    }

    if (deleted) {
      const invNo = deleted.no || deleted.billNo || id;
      const partyName = typeof deleted.party === "string" ? deleted.party : (deleted.partyName || (deleted.party as any)?.name || "");
      const partyIdStr = (deleted as any).partyId ? String((deleted as any).partyId) : undefined;

      // 1. Restore inventory lots for all items on this deleted invoice
      if (deleted.items && Array.isArray(deleted.items)) {
        for (const item of deleted.items) {
          if ((item.type || "S") !== "S") continue;
          const itemPcs = Number(item.pieces ?? (item as any).pc ?? (item as any).quantity ?? 1);
          const itemGross = Number(item.grossWeight ?? item.grossWt ?? item.netWt ?? 0);
          const itemLess = Number(item.lessWeight ?? item.lessWt ?? 0);
          const itemNet = Number(item.netWt ?? item.netWeight ?? Math.max(0, itemGross - itemLess) ?? 0);
          const queryId = item.lotId || item.lot || item.productId || "";
          const queryName = (item.itemName || item.description || "").trim().toLowerCase();

          let lot = null;
          if (queryId) {
            if (queryId.match(/^[0-9a-fA-F]{24}$/)) {
              lot = await InventoryLot.findById(queryId);
            }
            if (!lot) {
              lot = await InventoryLot.findOne({ $or: [{ lot: queryId }, { sku: queryId }, { barcode: queryId }] });
            }
          }
          if (!lot && queryName) {
            lot = await InventoryLot.findOne({
              $or: [
                { itemName: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
                { metal: { $regex: new RegExp(`^${queryName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, "i") } },
              ],
            });
          }

          if (lot) {
            const curPcs = Number(lot.pieces) || 0;
            const curGross = Number(lot.currentGrossWeight !== undefined && lot.currentGrossWeight !== null ? lot.currentGrossWeight : (lot.grossWeight || lot.weight || 0));
            const curLess = Number(lot.lessWeight) || 0;
            const curNet = Number(lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? lot.currentNetWeight : (lot.weight || 0));

            const newPcs = curPcs + itemPcs;
            const newGross = Number((curGross + itemGross).toFixed(3));
            const newLess = Number((curLess + itemLess).toFixed(3));
            const newNet = Number((curNet + itemNet).toFixed(3));

            const effTouch = (Number(lot.tunch || (lot as any).touch) || Number(item.touch) || 91.6) + (Number(lot.wstg) || 0);
            const newFineGold = Number(((newNet * effTouch) / 100).toFixed(3));
            const lotRate = Number(lot.ratePerGram) || 0;
            const newStockVal = lotRate > 0 ? Math.round(newNet * lotRate) : 0;
            const newStatus = newPcs <= 0 || newNet <= 0 ? "Out of Stock" : newPcs <= (lot.reorderLevel || 2) || newNet <= 50 ? "Low Stock" : "In Stock";

            lot.pieces = newPcs;
            lot.availableQuantity = newPcs;
            lot.grossWeight = newGross;
            lot.currentGrossWeight = newGross;
            lot.lessWeight = newLess;
            lot.weight = newNet;
            lot.currentNetWeight = newNet;
            lot.goldFineWeight = newFineGold;
            lot.currentStockValue = newStockVal;
            lot.status = newStatus;
            await lot.save();

            // Record stock return movement
            try {
              await StockMovement.create({
                movementId: `RESTOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                tenantId: lot.tenantId || "default-tenant",
                productId: String(lot._id),
                productName: lot.itemName || lot.lot,
                sku: lot.sku || lot.lot,
                movementType: "SALE_RETURN",
                referenceType: "INVOICE_DELETE",
                referenceId: invNo,
                date: new Date().toISOString().split("T")[0],
                quantityIn: itemPcs,
                quantityOut: 0,
                grossWeightIn: itemGross,
                grossWeightOut: 0,
                netWeightIn: itemNet,
                netWeightOut: 0,
                tunch: effTouch,
                goldFineWeight: newFineGold,
                rate: lotRate,
                totalValue: lotRate > 0 ? itemNet * lotRate : 0,
                remarks: `Invoice #${invNo} deleted - Restocked ${itemPcs} pcs, ${itemNet}g net (${itemGross}g gross) to inventory`,
              });
            } catch (mErr) {
              console.warn("[deleteInvoice Movement Log Warning]", mErr);
            }
          } else if (itemNet > 0 || itemGross > 0) {
            // Re-create the lot if it was completely removed from the system
            const lotCode = item.lot || item.tagNo || `LOT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            const effTouch = Number(item.touch || item.tunch || 91.6) + Number(item.wstg || item.wastage || 0);
            const fineG = Number(((itemNet * effTouch) / 100).toFixed(3));
            await InventoryLot.create({
              lot: lotCode,
              sku: lotCode,
              barcode: lotCode,
              itemName: item.itemName || item.description || "Restocked Item",
              category: (item.itemName || "").toLowerCase().includes("fine") ? "Bullion" : "Gold Jewellery",
              metal: (item.unit || "").includes("Silver") ? "Silver" : "Gold",
              purity: `${effTouch}%`,
              stamp: item.stamp || "22K",
              tunch: effTouch,
              wstg: 0,
              weight: itemNet,
              grossWeight: itemGross,
              lessWeight: itemLess,
              currentNetWeight: itemNet,
              currentGrossWeight: itemGross,
              pieces: itemPcs,
              availableQuantity: itemPcs,
              openingQuantity: itemPcs,
              goldFineWeight: fineG,
              ratePerGram: 0,
              currentStockValue: 0,
              status: "In Stock",
              warehouse: "HQ Vault",
              remark: `Restocked from deleted Invoice #${invNo}`,
            });
          }
        }
      }

      // 2. Delete SALE stock movements and audit logs for this deleted invoice
      if (invNo) {
        const regex = new RegExp(invNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), "i");
        await StockMovement.deleteMany({
          $or: [
            { referenceId: invNo, movementType: "SALE" },
            { referenceId: regex, movementType: "SALE" },
          ],
        });

        await AuditLog.deleteMany({
          $or: [
            { referenceId: invNo },
            { referenceNumber: invNo },
          ],
        });

        // 3. Find and delete all associated financial & universal ledger entries and linked receipts/cashbook records for this invoice
        const invoiceLedgerEntries = await LedgerEntry.find({
          $or: [
            { voucher: regex },
            { vno: regex },
            { particulars: regex },
            { sourceId: String(deleted._id) },
            { sourceId: invNo },
            { linkedInvoiceId: String(deleted._id) },
            { linkedInvoiceNo: invNo },
            { allocatedInvoiceIds: String(deleted._id) },
            { allocatedInvoiceIds: invNo },
          ],
        });

        const entryIds = invoiceLedgerEntries.map((e) => String(e._id));
        const voucherCodes = invoiceLedgerEntries.map((e) => e.voucher).filter(Boolean);

        await LedgerEntry.deleteMany({
          $or: [
            { _id: { $in: entryIds } },
            { reversalOfTransactionId: { $in: entryIds } },
            { sourceId: { $in: entryIds } },
            { voucher: regex },
            { vno: regex },
            { particulars: regex },
            { sourceId: String(deleted._id) },
            { sourceId: invNo },
            { linkedInvoiceId: String(deleted._id) },
            { linkedInvoiceNo: invNo },
            { allocatedInvoiceIds: String(deleted._id) },
            { allocatedInvoiceIds: invNo },
          ],
        });

        await UniversalLedgerEntry.deleteMany({
          $or: [
            { referenceId: String(deleted._id) },
            { referenceId: invNo },
            { referenceId: regex },
            { referenceNumber: invNo },
            { referenceNumber: regex },
            { referenceId: { $in: entryIds } },
            { referenceNumber: { $in: voucherCodes } },
          ],
        });
      }

      // 4. Cascade check for Customer's remaining invoices & payments
      if (partyName) {
        // Find remaining sales invoices for this party
        const remainingInvoices = await Invoice.find({
          $or: [
            { partyName: partyName },
            { party: partyName },
            { "party.name": partyName },
            ...(partyIdStr ? [{ partyId: partyIdStr }, { "party.id": partyIdStr }] : []),
          ],
        });

        // If NO invoices left for this customer, purge orphan receipts/settlements that were made against deleted invoices
        if (remainingInvoices.length === 0) {
          const orphanCustomerEntries = await LedgerEntry.find({
            $or: [
              { party: partyName },
              { account: partyName },
              ...(partyIdStr ? [{ partyId: partyIdStr }] : []),
            ],
            voucherType: { $regex: /jama|receipt|settlement|payment/i },
          });

          const orphanIds = orphanCustomerEntries.map((e) => String(e._id));
          const orphanVouchers = orphanCustomerEntries.map((e) => e.voucher).filter(Boolean);

          if (orphanIds.length > 0 || orphanVouchers.length > 0) {
            await LedgerEntry.deleteMany({
              $or: [
                { _id: { $in: orphanIds } },
                { voucher: { $in: orphanVouchers } },
                { vno: { $in: orphanVouchers } },
              ],
            });

            await UniversalLedgerEntry.deleteMany({
              $or: [
                { referenceId: { $in: orphanIds } },
                { referenceNumber: { $in: orphanVouchers } },
                { partyName: partyName },
              ],
            });
            console.log(`[deleteInvoice] Cleaned up ${orphanIds.length} orphan payment vouchers for party ${partyName} since 0 invoices remain.`);
          }
        } else {
          // If other invoices exist, reallocate remaining payments across them
          await syncCustomerInvoices(partyName, partyIdStr);
        }

        // Re-sync customer outstanding, gold balance, and profile totals
        await recalculateCustomerTotals(partyName, partyIdStr);
      }
    }

    res.json({ message: "Invoice deleted, inventory restocked, and customer profile updated", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
