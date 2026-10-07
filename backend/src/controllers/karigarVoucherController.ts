import { Request, Response } from "express";
import KarigarVoucher, { IKarigarVoucherItem } from "../models/KarigarVoucher";
import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import InventoryLot from "../models/InventoryLot";
import Jobwork from "../models/Jobwork";
import { parsePurityValue } from "../utils/purityUtils";
import { LedgerService, parseSafeDate } from "../services/LedgerService";
import { InventoryService } from "../services/InventoryService";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";



export const getVouchers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { karigarId, voucherType, party } = req.query;

    const activeKarigars = await Karigar.find().lean();
    if (activeKarigars.length === 0) {
      res.json([]);
      return;
    }

    const validKarigarNames = new Set(activeKarigars.map((k) => k.name.trim().toLowerCase()));
    const validKarigarIds = new Set(activeKarigars.map((k) => k._id.toString()));
    const validKarigarCodes = new Set(activeKarigars.map((k) => k.code?.trim().toLowerCase()).filter(Boolean));

    const query: any = {};
    if (karigarId) query.karigarId = karigarId;
    if (voucherType) query.voucherType = voucherType;
    if (party) query.karigarName = party;

    const vouchers = await KarigarVoucher.find(query).sort({ createdAt: -1 }).lean();
    const filtered = vouchers.filter((vch) => {
      const nameMatch = vch.karigarName && validKarigarNames.has(vch.karigarName.trim().toLowerCase());
      const idMatch = vch.karigarId && validKarigarIds.has(vch.karigarId.toString());
      const codeMatch = vch.karigarId && validKarigarCodes.has(vch.karigarId.toString().trim().toLowerCase());
      return nameMatch || idMatch || codeMatch;
    });

    res.json(filtered);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createIssueVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      series = "STK ISSUE M",
      billNo,
      date,
      karigarId,
      karigarName,
      isFinalVoucher = true,
      narration = "",
      items = [],
    } = req.body;

    const { date: safeDateObj, dateStr: voucherDate } = parseSafeDate(date);

    if (!karigarId && !karigarName) {
      res.status(400).json({ error: "Karigar / Party selection is required" });
      return;
    }

    // Find Karigar
    let karigar = null;
    if (karigarId) {
      karigar = (await Karigar.findById(karigarId)) || (await Karigar.findOne({ code: karigarId }));
    }
    if (!karigar && karigarName) {
      karigar = await Karigar.findOne({ name: karigarName });
    }

    if (!karigar) {
      res.status(400).json({ error: "Karigar profile not found. Please create a Karigar profile before issuing vouchers." });
      return;
    }

    const partyName = karigar.name;
    const kId = karigar._id.toString();

    // Auto-generate Bill No if not provided
    let finalBillNo = billNo;
    if (!finalBillNo) {
      const issueCount = await KarigarVoucher.countDocuments({ voucherType: "ISSUE" });
      finalBillNo = `IVL\\${issueCount + 1}`;
    }

    // Process and calculate line items
    let totalGrossWeight = 0;
    let totalLessWeight = 0;
    let totalNetWeight = 0;
    let totalDiamondWeight = 0;
    let totalDiamondPcs = 0;
    let totalFineGold = 0;
    let totalLabour = 0;
    let totalAmount = 0;

    const processedItems: IKarigarVoucherItem[] = items.map((item: any) => {
      const gross = Number(item.grossWeight ?? item.wt) || 0;
      const less = Number(item.lessWeight) || 0;
      const net = Math.max(0, gross - less);
      const tunch = Number(item.tunch ?? item.tounch ?? item.touch ?? item.purity) || 0;
      const wstg = Number(item.wastage) || 0;
      const diaWt = Number(item.diamondWeight) || 0;
      const pcs = Number(item.pieces || item.pc) || 0;
      const lbr = Number(item.labour) || 0;

      // Fine Gold Calculation: Net.Wt * (Tunch + Wstg) / 100
      let fine = Number(item.fineGold ?? item.fine);
      if (isNaN(fine) || fine === undefined || fine === 0) {
        fine = (net * (tunch + wstg)) / 100;
      }

      totalGrossWeight += gross;
      totalLessWeight += less;
      totalNetWeight += net;
      totalDiamondWeight += diaWt;
      totalDiamondPcs += pcs;
      totalFineGold += fine;
      totalLabour += lbr;
      totalAmount += Number(item.total) || 0;

      return {
        sourceLotId: item.sourceLotId || "",
        tagNo: item.tagNo || "",
        itemName: item.itemName || item.name || "Gold Item",
        pieces: pcs,
        remarks: item.remarks || "",
        stamp: item.stamp || "24K",
        grossWeight: gross,
        lessWeight: less,
        netWeight: net,
        tunch: tunch,
        wastage: wstg,
        rate: Number(item.rate) || 0,
        diamondWeight: diaWt,
        labour: lbr,
        calcOn: item.calcOn || "Wt",
        fineGold: fine,
        total: Number(item.total) || 0,
      };
    });

    const lastBalance = karigar ? (karigar.fineGoldBalance || 0) : 0;
    const netBalance = lastBalance + totalFineGold;

    const openingDiaWeight = karigar ? (karigar.diamondBalance || 0) : 0;
    const closingDiaWeight = openingDiaWeight + totalDiamondWeight;
    const openingDiaPcs = karigar ? (karigar.diamondPcs || 0) : 0;
    const closingDiaPcs = openingDiaPcs + totalDiamondPcs;

    const newVoucher = new KarigarVoucher({
      voucherType: "ISSUE",
      series,
      billNo: finalBillNo,
      date: voucherDate,
      karigarId: kId,
      karigarName: partyName,
      groupName: "KARIGAR",
      isFinalVoucher,
      narration,
      items: processedItems,
      totalGrossWeight,
      totalLessWeight,
      totalNetWeight,
      totalDiamondWeight,
      totalDiamondPcs,
      totalFineGold,
      totalLabour,
      totalAmount,
      lastBalance,
      netBalance,
      openingDiaWeight,
      closingDiaWeight,
      openingDiaPcs,
      closingDiaPcs,
    });

    const saved = await newVoucher.save();

    // Update Karigar Balances
    if (karigar) {
      karigar.fineGoldBalance = (karigar.fineGoldBalance || 0) + totalFineGold;
      karigar.diamondBalance = (karigar.diamondBalance || 0) + totalDiamondWeight;
      karigar.diamondPcs = (karigar.diamondPcs || 0) + totalDiamondPcs;
      karigar.goldIssued = (karigar.goldIssued || 0) + totalFineGold;
      karigar.jobCount = (karigar.jobCount || 0) + 1;
      await karigar.save();
    }

    // Deduct Issued Metal from Inventory Lots (Stock Inward / Outward ledger integration)
    for (const it of processedItems) {
      const lotRef = it.sourceLotId || it.tagNo;
      let targetLot = null;
      if (lotRef) {
        try {
          targetLot = await InventoryLot.findById(lotRef);
        } catch (_) {}
        if (!targetLot) {
          targetLot = await InventoryLot.findOne({
            $or: [{ lot: lotRef }, { sku: lotRef }, { barcode: lotRef }],
          });
        }
      }
      if (!targetLot && it.itemName) {
        targetLot = await InventoryLot.findOne({
          itemName: it.itemName,
          currentNetWeight: { $gt: 0 },
        });
      }

      if (targetLot) {
        const issueGross = Number(it.grossWeight) || 0;
        const issueNet = Number(it.netWeight) || issueGross;
        try {
          await InventoryService.recordMovement({
            tenantId: targetLot.tenantId || "default-tenant",
            productId: String(targetLot._id),
            movementType: "KARIGAR_ISSUE",
            referenceType: "KARIGAR_VOUCHER",
            referenceId: finalBillNo,
            quantity: it.pieces || 0,
            grossWeight: issueGross,
            netWeight: issueNet,
            rate: targetLot.ratePerGram || 0,
            totalValue: (targetLot.ratePerGram || 0) * issueNet,
            locationId: targetLot.locationId || "MAIN_VAULT",
            locationName: targetLot.warehouse || "HQ Vault",
            remarks: `Issued to Karigar ${partyName} (Voucher ${finalBillNo})`,
            allowNegativeStock: true,
          });
        } catch (invErr) {
          console.warn("[karigarVoucherController Issue Inventory Deduction Warning]", invErr);
        }
      }
    }

    // Ledger Entry for Debit
    await LedgerEntry.create({
      date: voucherDate,
      voucher: finalBillNo,
      vno: finalBillNo,
      party: partyName,
      partyId: kId,
      account: "FINE GOLD ISSUE A/C",
      particulars: `Issue Voucher ${finalBillNo} — Issued ${totalFineGold.toFixed(3)}g Fine Gold & ${totalDiamondWeight} ct Diamonds`,
      debit: totalAmount,
      goldDebit: totalFineGold,
      credit: 0,
      balance: netBalance,
      voucherType: "Fine Gold Issue",
      items: processedItems,
    });

    // Record Universal Ledger Entry for Karigar Issue
    try {
      await LedgerService.recordTransaction({
        tenantId: saved.tenantId || "default-tenant",
        module: "KARIGAR",
        subModule: "KARIGAR_ISSUE_VOUCHER",
        transactionType: "KARIGAR_ISSUE",
        transactionDate: safeDateObj,
        dateStr: voucherDate,
        referenceType: "KARIGAR_VOUCHER",
        referenceId: String(saved._id),
        referenceNumber: finalBillNo,
        partyType: "Karigar",
        partyId: kId,
        partyName: partyName,
        grossWeight: totalGrossWeight,
        netWeight: totalNetWeight,
        fineWeight: totalFineGold,
        outFineWeight: totalFineGold,
        outWeight: totalNetWeight,
        totalAmount: totalAmount,
        debitAmount: totalAmount,
        performedBy: "System Admin",
        notes: `Karigar Issue Voucher #${finalBillNo} for ${partyName}`,
        remarks: `Fine Gold: ${totalFineGold.toFixed(3)}g, Diamonds: ${totalDiamondWeight} ct`,
      });

      await LedgerService.logAudit({
        user: "System Admin",
        action: "CREATE",
        module: "KARIGAR",
        recordId: finalBillNo,
        recordTitle: `Karigar Issue Voucher ${finalBillNo}`,
        newValue: saved,
      });
    } catch (uErr) {
      console.warn("[karigarVoucherController Issue Ledger Warning]", uErr);
    }

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const createReceiveVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      series = "STK RECEIVE M",
      billNo,
      date,
      karigarId,
      karigarName,
      isFinalVoucher = true,
      narration = "",
      items = [],
    } = req.body;

    const { date: safeDateObj, dateStr: voucherDate } = parseSafeDate(date);

    if (!karigarId && !karigarName) {
      res.status(400).json({ error: "Karigar / Party selection is required" });
      return;
    }

    let karigar = null;
    if (karigarId) {
      karigar = (await Karigar.findById(karigarId)) || (await Karigar.findOne({ code: karigarId }));
    }
    if (!karigar && karigarName) {
      karigar = await Karigar.findOne({ name: karigarName });
    }

    if (!karigar) {
      res.status(400).json({ error: "Karigar profile not found. Please create a Karigar profile before receiving items." });
      return;
    }

    const partyName = karigar.name;
    const kId = karigar._id.toString();

    let finalBillNo = billNo;
    if (!finalBillNo) {
      const receiveCount = await KarigarVoucher.countDocuments({ voucherType: "RECEIVE" });
      finalBillNo = `RVL\\${receiveCount + 1}`;
    }

    let totalGrossWeight = 0;
    let totalLessWeight = 0;
    let totalNetWeight = 0;
    let totalDiamondWeight = 0;
    let totalDiamondPcs = 0;
    let totalFineGold = 0;
    let totalLabour = 0;
    let totalAmount = 0;

    const processedItems: IKarigarVoucherItem[] = items.map((item: any) => {
      const gross = Number(item.grossWeight) || 0;
      const less = Number(item.lessWeight) || 0;
      const net = Math.max(0, gross - less);
      const tunch = Number(item.tunch) || 0;
      const wstg = Number(item.wastage) || 0;
      const diaWt = Number(item.diamondWeight) || 0;
      const pcs = Number(item.pieces) || 0;
      const lbr = Number(item.labour) || 0;

      // Fine Gold Calculation: Net.Wt * (Tunch + Wstg) / 100
      let fine = Number(item.fineGold);
      if (isNaN(fine) || fine === undefined || fine === 0) {
        if (tunch > 0) {
          fine = (net * (tunch + wstg)) / 100;
        } else {
          fine = 0;
        }
      }

      totalGrossWeight += gross;
      totalLessWeight += less;
      totalNetWeight += net;
      totalDiamondWeight += diaWt;
      totalDiamondPcs += pcs;
      totalFineGold += fine;
      totalLabour += lbr;
      totalAmount += Number(item.total) || 0;

      return {
        tagNo: item.tagNo || "",
        itemName: item.itemName || "Gold Ornament",
        pieces: pcs,
        remarks: item.remarks || "",
        stamp: item.stamp || "18K",
        grossWeight: gross,
        lessWeight: less,
        netWeight: net,
        tunch: tunch,
        wastage: wstg,
        rate: Number(item.rate) || 0,
        diamondWeight: diaWt,
        labour: lbr,
        calcOn: item.calcOn || "Wt",
        fineGold: fine,
        total: Number(item.total) || 0,
      };
    });

    const lastBalance = karigar ? (karigar.fineGoldBalance || 0) : 0;
    const netBalance = lastBalance - totalFineGold;

    const openingDiaWeight = karigar ? (karigar.diamondBalance || 0) : 0;
    const closingDiaWeight = openingDiaWeight - totalDiamondWeight;
    const openingDiaPcs = karigar ? (karigar.diamondPcs || 0) : 0;
    const closingDiaPcs = openingDiaPcs - totalDiamondPcs;

    const newVoucher = new KarigarVoucher({
      voucherType: "RECEIVE",
      series,
      billNo: finalBillNo,
      date: voucherDate,
      karigarId: kId,
      karigarName: partyName,
      groupName: "KARIGAR",
      isFinalVoucher,
      narration,
      items: processedItems,
      totalGrossWeight,
      totalLessWeight,
      totalNetWeight,
      totalDiamondWeight,
      totalDiamondPcs,
      totalFineGold,
      totalLabour,
      totalAmount,
      lastBalance,
      netBalance,
      openingDiaWeight,
      closingDiaWeight,
      openingDiaPcs,
      closingDiaPcs,
    });

    const saved = await newVoucher.save();

    // Update Karigar Balances
    if (karigar) {
      karigar.fineGoldBalance = (karigar.fineGoldBalance || 0) - totalFineGold;
      karigar.diamondBalance = Math.max(0, (karigar.diamondBalance || 0) - totalDiamondWeight);
      karigar.diamondPcs = Math.max(0, (karigar.diamondPcs || 0) - totalDiamondPcs);
      karigar.goldReturned = (karigar.goldReturned || 0) + totalFineGold;
      await karigar.save();
    }

    // Auto-create finished Inventory Lots in Stock Vault for received items
    // Auto-create finished Inventory Lots in Stock Vault for received items
    for (const it of processedItems) {
      if (it.netWeight && it.netWeight > 0) {
        const lotCount = await InventoryLot.countDocuments();
        const lotNo = `LOT-REC-${202600 + lotCount + 1}`;
        const itemTunch = Number(it.tunch) || 91.6;
        const itemWstg = Number(it.wastage) || 0;
        const itemEffTouch = itemTunch + itemWstg;
        const fineWeight = it.fineGold !== undefined && Number(it.fineGold) > 0
          ? Number(it.fineGold)
          : parseFloat(((Number(it.netWeight) * itemEffTouch) / 100).toFixed(3));

        const pcsCount = Number(it.pieces) || 0;
        const ratePerGram = Number(it.rate) || 0;
        const isCashLabour = it.calcOn === "Amt" || it.calcOn === "Wt" || it.calcOn === "Pc";
        const labourVal = isCashLabour ? (Number(it.labour) || 0) : 0;
        const totalVal = Number(it.total) || (ratePerGram > 0 ? Math.round(it.netWeight * ratePerGram + (it.calcOn === "Pc" ? pcsCount * labourVal : it.netWeight * labourVal)) : 0);

        await InventoryLot.create({
          lot: lotNo,
          sku: lotNo,
          barcode: lotNo,
          itemName: it.itemName,
          category: (it as any).category || (it.itemName?.toLowerCase().includes("fine") ? "Bullion" : "Gold Jewellery"),
          metal: `Gold ${it.stamp || "22K"}`,
          purity: `${itemEffTouch}% (${it.stamp || "22K"})`,
          stamp: it.stamp || "22K",
          tunch: itemEffTouch,
          wstg: itemWstg,
          weight: it.netWeight,
          grossWeight: it.grossWeight,
          lessWeight: it.lessWeight || 0,
          currentNetWeight: it.netWeight,
          currentGrossWeight: it.grossWeight,
          pieces: pcsCount,
          availableQuantity: pcsCount,
          openingQuantity: pcsCount,
          goldFineWeight: fineWeight,
          ratePerGram: ratePerGram,
          labourRate: labourVal,
          labourOn: it.calcOn || "Wt",
          currentStockValue: totalVal,
          openingValue: totalVal,
          warehouse: (it as any).warehouse || "HQ Vault",
          supplier: `Karigar Receive (${partyName} — ${finalBillNo})`,
          status: "In Stock",
          remark: `Received from Karigar ${partyName} via Voucher ${finalBillNo} (Tunch: ${it.tunch}%, Wstg: ${it.wastage}%)`,
        });
      }
    }

    // Ledger Entry for Credit
    await LedgerEntry.create({
      date: voucherDate,
      voucher: finalBillNo,
      vno: finalBillNo,
      party: partyName,
      account: "FINE GOLD RECEIVE A/C",
      particulars: `Receive Voucher ${finalBillNo} — Received ${totalFineGold.toFixed(3)}g Fine Gold & ${totalDiamondWeight} ct Diamonds`,
      debit: 0,
      credit: totalFineGold,
      balance: netBalance,
      voucherType: "Fine Gold Receive",
    });

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// POST /api/karigar-vouchers/multi-karigar-settle
// Handles 3-Karigar Multi-Stage Jewellery Production Pipeline:
// K1 (Goldsmith): Base Gold return (e.g. HAR 100g @ 84T + 3% Lab = 87g Fine credited to K1 Khata)
// K2 (Stone Setter / Jadau): Weight increase (e.g. 105g - 100g = 5g credited to K2 Khata)
// K3 (Polisher / Finisher): Polish labour (e.g. 105g × 0.6% = 630 mg / 0.630g Fine credited to K3 Khata)
// Final Lot Inward: Inwarded directly into Inventory as 'In Stock' ready for sale!
export const createMultiKarigarProductionSettle = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      date,
      series = "STK RECEIVE M",
      itemName = "HAR",
      stamp = "22K",
      category = "Gold Jewellery",
      pieces = 0,
      destinationVault = "HQ Vault",
      narration = "",
      karigar1,
      karigar2,
      karigar3,
      finalInventory,
      items: incomingItems,
    } = req.body;

    const { date: safeDateObj, dateStr: voucherDate } = parseSafeDate(date);

    if (!karigar1 || (!karigar1.karigarId && !karigar1.karigarName)) {
      res.status(400).json({ error: "1st Karigar (Goldsmith / Ghadai) selection is required" });
      return;
    }

    // 1. Resolve Karigar 1 (Goldsmith)
    let k1Doc = null;
    if (karigar1.karigarId) {
      k1Doc = (await Karigar.findById(karigar1.karigarId)) || (await Karigar.findOne({ code: karigar1.karigarId }));
    }
    if (!k1Doc && karigar1.karigarName) {
      k1Doc = await Karigar.findOne({ name: karigar1.karigarName });
    }
    if (!k1Doc) {
      res.status(400).json({ error: "1st Karigar profile not found. Please create or select a valid artisan." });
      return;
    }

    // 2. Resolve Karigar 2 (Stone Setter / Jadayi - if selected)
    let k2Doc = null;
    if (karigar2 && (karigar2.karigarId || karigar2.karigarName)) {
      if (karigar2.karigarId) {
        k2Doc = (await Karigar.findById(karigar2.karigarId)) || (await Karigar.findOne({ code: karigar2.karigarId }));
      }
      if (!k2Doc && karigar2.karigarName) {
        k2Doc = await Karigar.findOne({ name: karigar2.karigarName });
      }
    }

    // 3. Resolve Karigar 3 (Polisher / Finisher - if selected)
    let k3Doc = null;
    if (karigar3 && (karigar3.karigarId || karigar3.karigarName)) {
      if (karigar3.karigarId) {
        k3Doc = (await Karigar.findById(karigar3.karigarId)) || (await Karigar.findOne({ code: karigar3.karigarId }));
      }
      if (!k3Doc && karigar3.karigarName) {
        k3Doc = await Karigar.findOne({ name: karigar3.karigarName });
      }
    }

    const baseReceiveCount = await KarigarVoucher.countDocuments({ voucherType: "RECEIVE" });
    const mainBillNo = `RVL-MK\\${baseReceiveCount + 1}`;
    const billNoK1 = `${mainBillNo}-K1`;

    const createdVouchers: any = {};

    // ----------------------------------------------------
    // NORMALIZE ITEMS LIST (SUPPORT BOTH SINGLE & MULTI-ITEM / BULK)
    // ----------------------------------------------------
    let normalizedItems: Array<{
      itemName: string;
      stamp: string;
      category: string;
      baseGoldWeight: number;
      tunch: number;
      labWastage: number;
      effectiveTouch: number;
      fineGold: number;
      pieces: number;
      stoneWeight: number;
      grossWeight: number;
      netWeight: number;
      remarks?: string;
    }> = [];

    if (Array.isArray(incomingItems) && incomingItems.length > 0) {
      normalizedItems = incomingItems.map((it: any, idx: number) => {
        const iName = (it.itemName || itemName || `ITEM-${idx + 1}`).toUpperCase().trim();
        const iStamp = it.stamp || stamp || "22K";
        const iCategory = it.category || category || "Gold Jewellery";
        const iBase = Number(it.baseGoldWeight || 0) > 0 ? Number(it.baseGoldWeight) : Number(it.netWeight || it.grossWeight || 0);
        const iTunch = Number(it.tunch) || 0;
        const iLab = Number(it.labWastage ?? it.lab ?? it.wastage) || 0;
        const iEff = it.effectiveTouch ? Number(it.effectiveTouch) : (iTunch + iLab);
        const iStone = Number(it.stoneWeight) || 0;
        const iGross = Number(it.grossWeight) > 0 ? Number(it.grossWeight) : (iBase + iStone);
        const iNet = Number(it.netWeight) > 0 ? Number(it.netWeight) : Math.max(0, iGross - iStone);
        const iFine = Number(it.fineGold) > 0
          ? Number(it.fineGold)
          : parseFloat(((iNet * iEff) / 100).toFixed(3));
        const iPieces = Number(it.pieces) || 1;

        return {
          itemName: iName,
          stamp: iStamp,
          category: iCategory,
          baseGoldWeight: iBase,
          tunch: iTunch,
          labWastage: iLab,
          effectiveTouch: iEff,
          fineGold: iFine,
          pieces: iPieces,
          stoneWeight: iStone,
          grossWeight: iGross,
          netWeight: iNet,
          remarks: it.remarks || `Item ${idx + 1}: ${iName}`,
        };
      });
    } else {
      const k1Base = Number(karigar1.baseGoldWeight) || 0;
      const k1Tunch = Number(karigar1.tunch) || 0;
      const k1Lab = Number(karigar1.labWastage ?? karigar1.lab) || 0;
      const k1Eff = k1Tunch + k1Lab;
      const k1Fine = Number(karigar1.fineGold) > 0
        ? Number(karigar1.fineGold)
        : parseFloat(((k1Base * k1Eff) / 100).toFixed(3));
      const k2Stone = Number(karigar2?.stoneWeight) || 0;
      const kGross = Number(karigar2?.totalGrossWeight) || (k1Base + k2Stone);
      const kPieces = pieces === "" || pieces === undefined ? 1 : (Number(pieces) || 1);

      normalizedItems = [
        {
          itemName: (itemName || "GOLD ORNAMENT").toUpperCase().trim(),
          stamp: stamp || "22K",
          category: category || "Gold Jewellery",
          baseGoldWeight: k1Base,
          tunch: k1Tunch,
          labWastage: k1Lab,
          effectiveTouch: k1Eff,
          fineGold: k1Fine,
          pieces: kPieces,
          stoneWeight: k2Stone,
          grossWeight: kGross,
          netWeight: k1Base,
          remarks: `Single Item Production: ${itemName}`,
        },
      ];
    }

    // Aggregate totals for Stage 1
    const totalK1BaseWt = parseFloat(normalizedItems.reduce((sum, it) => sum + it.baseGoldWeight, 0).toFixed(3));
    const totalK1FineGold = parseFloat(normalizedItems.reduce((sum, it) => sum + it.fineGold, 0).toFixed(3));
    const totalPieces = normalizedItems.reduce((sum, it) => sum + it.pieces, 0);

    // ----------------------------------------------------
    // STAGE 1: KARIGAR 1 (Goldsmith / Ghadai / Dhalaai)
    // ----------------------------------------------------
    const skipStage1Credit = Boolean(req.body.skipStage1Credit || req.body.alreadyReceivedFromK1 || (Number(req.body.startStage) >= 2));

    if (!skipStage1Credit) {
      const k1Items: IKarigarVoucherItem[] = normalizedItems.map((it, idx) => ({
        tagNo: `${billNoK1}-${idx + 1}`,
        itemName: it.itemName,
        category: it.category,
        stamp: it.stamp,
        grossWeight: it.baseGoldWeight,
        netWeight: it.baseGoldWeight,
        lessWeight: 0,
        tunch: it.tunch,
        wastage: it.labWastage,
        fineGold: it.fineGold,
        rate: 0,
        labour: 0,
        calcOn: "%",
        total: 0,
        pieces: it.pieces,
        remarks: `Stage 1 Return: ${it.itemName} (${it.baseGoldWeight}g @ ${it.tunch}T + ${it.labWastage}% Lab = ${it.fineGold}g Fine credited to ${k1Doc.name})`,
      }));

      const k1LastBal = k1Doc.fineGoldBalance || 0;
      const k1NetBal = k1LastBal - totalK1FineGold;

      const isStage1Only = Number(req.body.saveOnlyStage) === 1;
      const vchK1 = new KarigarVoucher({
        voucherType: "RECEIVE",
        series,
        billNo: billNoK1,
        date: voucherDate,
        karigarId: k1Doc._id.toString(),
        karigarName: k1Doc.name,
        groupName: "KARIGAR",
        isFinalVoucher: !isStage1Only,
        isPendingStage: isStage1Only,
        stageStatus: isStage1Only ? "STAGE1_SAVED" : "COMPLETED",
        narration: narration || `Multi-Stage Karigar Production: Stage 1 Goldsmith Return (${normalizedItems.length} items, total ${totalK1BaseWt}g base gold). Credited ${totalK1FineGold}g Fine Gold to ${k1Doc.name}.`,
        items: k1Items,
        totalGrossWeight: totalK1BaseWt,
        totalLessWeight: 0,
        totalNetWeight: totalK1BaseWt,
        totalFineGold: totalK1FineGold,
        totalLabour: 0,
        totalAmount: 0,
        lastBalance: k1LastBal,
        netBalance: k1NetBal,
      });
      const savedVchK1 = await vchK1.save();
      createdVouchers.karigar1 = savedVchK1;

      // Update Karigar 1 fine gold balance
      k1Doc.fineGoldBalance = (k1Doc.fineGoldBalance || 0) - totalK1FineGold;
      k1Doc.fineGoldKhata = (k1Doc.fineGoldKhata || 0) - totalK1FineGold;
      k1Doc.goldReturned = (k1Doc.goldReturned || 0) + totalK1FineGold;
      await k1Doc.save();

      await LedgerEntry.create({
        date: voucherDate,
        voucher: billNoK1,
        vno: billNoK1,
        party: k1Doc.name,
        partyId: k1Doc._id.toString(),
        account: "FINE GOLD RECEIVE A/C",
        particulars: `Receive Voucher ${billNoK1} — Stage 1 Goldsmith Return (${normalizedItems.map((i) => i.itemName).join(", ")}) — ${totalK1FineGold}g Fine Gold credited`,
        debit: 0,
        credit: totalK1FineGold,
        balance: k1NetBal,
        voucherType: "Fine Gold Receive",
        items: k1Items,
      });

      try {
        await LedgerService.recordTransaction({
          tenantId: k1Doc.tenantId || "default-tenant",
          module: "KARIGAR",
          subModule: "STAGE1_GOLDSMITH_RECEIVE",
          transactionType: "KARIGAR_RECEIVE",
          transactionDate: safeDateObj,
          dateStr: voucherDate,
          referenceType: "KARIGAR_VOUCHER",
          referenceId: String(savedVchK1._id),
          referenceNumber: billNoK1,
          partyType: "Karigar",
          partyId: k1Doc._id.toString(),
          partyName: k1Doc.name,
          grossWeight: totalK1BaseWt,
          netWeight: totalK1BaseWt,
          fineWeight: totalK1FineGold,
          inFineWeight: totalK1FineGold,
          inWeight: totalK1BaseWt,
          totalAmount: 0,
          performedBy: "System Admin",
          notes: `Stage 1 Return: ${normalizedItems.map((i) => i.itemName).join(", ")} from ${k1Doc.name} (${totalK1FineGold}g Fine Gold credited)`,
        });
      } catch (e1) {
        console.warn("[Multi-Karigar Stage 1 Ledger Warn]", e1);
      }
    } else {
      createdVouchers.karigar1 = {
        skipped: true,
        karigarName: k1Doc.name,
        reason: "Already credited in Stage 1 profile save",
      };
    }

    // If caller requested to save only in Karigar 1 profile (to continue Jadau/Polish later)
    if (Number(req.body.saveOnlyStage) === 1) {
      res.status(201).json({
        success: true,
        message: `Saved successfully in Karigar 1 (${k1Doc.name}) profile! ${totalK1FineGold.toFixed(3)}g Fine Gold credited.`,
        data: {
          mainBillNo,
          stageCompleted: 1,
          vouchers: createdVouchers,
          k1Doc: {
            id: k1Doc._id,
            name: k1Doc.name,
            fineGoldBalance: k1Doc.fineGoldBalance,
          },
          items: normalizedItems,
        },
      });
      return;
    }

    // ----------------------------------------------------
    // STAGE 2: KARIGAR 2 (Stone Setter / Jadayi)
    // ----------------------------------------------------
    let totalK2ExtraWt = 0;
    let totalK2FineCredit = 0;
    const skipStage2Credit = Boolean(req.body.skipStage2Credit || (Number(req.body.startStage) >= 3));

    if (k2Doc && karigar2) {
      const explicitExtra = Number(karigar2.stoneWeight) || 0;
      const k2TotalGross = Number(karigar2.totalGrossWeight) || 0;
      const computedExtra = k2TotalGross > 0 ? Math.max(0, k2TotalGross - totalK1BaseWt) : 0;
      const itemSumExtra = normalizedItems.reduce((s, it) => s + (it.stoneWeight || 0), 0);

      totalK2ExtraWt = explicitExtra > 0 ? explicitExtra : (itemSumExtra > 0 ? itemSumExtra : computedExtra);
      totalK2FineCredit = Number(karigar2.fineGoldCredit) > 0 ? Number(karigar2.fineGoldCredit) : totalK2ExtraWt;

      if (!skipStage2Credit) {
        const billNoK2 = `${mainBillNo}-K2`;
        const k2Items: IKarigarVoucherItem[] = normalizedItems.map((it, idx) => {
          const itemStone = it.stoneWeight > 0 ? it.stoneWeight : (totalK2ExtraWt / (normalizedItems.length || 1));
          return {
            tagNo: `${billNoK2}-${idx + 1}`,
            itemName: `${it.itemName} (Stone & Jadau Setting)`,
            category: "Stones / Setting",
            stamp: it.stamp,
            grossWeight: itemStone,
            netWeight: itemStone,
            lessWeight: 0,
            tunch: 100,
            wastage: 0,
            fineGold: itemStone,
            rate: 0,
            labour: 0,
            calcOn: "Wt",
            total: 0,
            pieces: it.pieces,
            remarks: `Stage 2 Stone/Setting: +${itemStone.toFixed(3)}g extra stone weight added to ${it.itemName}`,
          };
        });

        const k2LastBal = k2Doc.fineGoldBalance || 0;
        const k2NetBal = k2LastBal - totalK2FineCredit;

        const vchK2 = new KarigarVoucher({
          voucherType: "RECEIVE",
          series,
          billNo: billNoK2,
          date: voucherDate,
          karigarId: k2Doc._id.toString(),
          karigarName: k2Doc.name,
          groupName: "KARIGAR",
          isFinalVoucher: true,
          narration: `Multi-Stage Karigar Production: Stage 2 Stone/Setting. ${totalK2ExtraWt}g stone weight added to ${normalizedItems.map((i) => i.itemName).join(", ")}. Credited ${totalK2FineCredit}g to ${k2Doc.name}.`,
          items: k2Items,
          totalGrossWeight: totalK2ExtraWt,
          totalLessWeight: 0,
          totalNetWeight: totalK2ExtraWt,
          totalFineGold: totalK2FineCredit,
          totalLabour: 0,
          totalAmount: 0,
          lastBalance: k2LastBal,
          netBalance: k2NetBal,
        });
        const savedVchK2 = await vchK2.save();
        createdVouchers.karigar2 = savedVchK2;

        k2Doc.fineGoldBalance = (k2Doc.fineGoldBalance || 0) - totalK2FineCredit;
        k2Doc.fineGoldKhata = (k2Doc.fineGoldKhata || 0) - totalK2FineCredit;
        k2Doc.goldReturned = (k2Doc.goldReturned || 0) + totalK2FineCredit;
        await k2Doc.save();

        await LedgerEntry.create({
          date: voucherDate,
          voucher: billNoK2,
          vno: billNoK2,
          party: k2Doc.name,
          partyId: k2Doc._id.toString(),
          account: "FINE GOLD RECEIVE A/C",
          particulars: `Receive Voucher ${billNoK2} — Added ${totalK2ExtraWt}g Stone/Setting to ${normalizedItems.map((i) => i.itemName).join(", ")} (${totalK2FineCredit}g credited to ${k2Doc.name})`,
          debit: 0,
          credit: totalK2FineCredit,
          balance: k2NetBal,
          voucherType: "Fine Gold Receive",
          items: k2Items,
        });

        try {
          await LedgerService.recordTransaction({
            tenantId: k2Doc.tenantId || "default-tenant",
            module: "KARIGAR",
            subModule: "STAGE2_STONE_SETTING_CREDIT",
            transactionType: "KARIGAR_RECEIVE",
            transactionDate: safeDateObj,
            dateStr: voucherDate,
            referenceType: "KARIGAR_VOUCHER",
            referenceId: String(savedVchK2._id),
            referenceNumber: billNoK2,
            partyType: "Karigar",
            partyId: k2Doc._id.toString(),
            partyName: k2Doc.name,
            grossWeight: totalK2ExtraWt,
            netWeight: totalK2ExtraWt,
            fineWeight: totalK2FineCredit,
            inFineWeight: totalK2FineCredit,
            inWeight: totalK2ExtraWt,
            totalAmount: 0,
            performedBy: "System Admin",
            notes: `Stage 2 Stone/Setting: +${totalK2ExtraWt}g on ${normalizedItems.map((i) => i.itemName).join(", ")} credited to ${k2Doc.name}`,
          });
        } catch (e2) {
          console.warn("[Multi-Karigar Stage 2 Ledger Warn]", e2);
        }
      } else {
        createdVouchers.karigar2 = {
          skipped: true,
          karigarName: k2Doc.name,
          reason: "Already credited in Stage 2 profile save",
        };
      }

      // If caller requested to save after Stage 2 Jadau (to continue Polish later)
      if (Number(req.body.saveOnlyStage) === 2) {
        res.status(201).json({
          success: true,
          message: `Saved successfully after Stage 2 Jadau! Credited in Karigar profile.`,
          data: {
            mainBillNo,
            stageCompleted: 2,
            vouchers: createdVouchers,
            items: normalizedItems,
          },
        });
        return;
      }
    }

    // ----------------------------------------------------
    // STAGE 3: KARIGAR 3 (Polisher / Finisher)
    // ----------------------------------------------------
    let k3WeightDiff = 0;
    let k3GrossLabFine = 0;
    let k3LabourFine = 0;
    let k3LabourCash = 0;
    if (k3Doc && karigar3) {
      const k3IncomingWt = Number(karigar3.incomingWeight) || (totalK1BaseWt + totalK2ExtraWt);
      const k3NewTotalWt = Number(karigar3.newTotalWeight) > 0 ? Number(karigar3.newTotalWeight) : (Number(karigar3.itemWeight) || k3IncomingWt);
      const k3ItemWt = k3NewTotalWt;
      k3WeightDiff = Number(karigar3.weightDifference) !== undefined && karigar3.weightDifference !== null
        ? Number(karigar3.weightDifference)
        : parseFloat(Math.max(0, k3IncomingWt - k3NewTotalWt).toFixed(3));

      const k3LabPercent = Number(karigar3.labourPercent ?? karigar3.labourRate) || 0;
      k3GrossLabFine = Number(karigar3.grossLabourFineGold) > 0
        ? Number(karigar3.grossLabourFineGold)
        : (k3LabPercent > 0 ? parseFloat(((k3NewTotalWt * k3LabPercent) / 100).toFixed(3)) : 0);

      k3LabourFine = parseFloat((k3GrossLabFine - k3WeightDiff).toFixed(3));
      k3LabourCash = Number(karigar3.labourCashAmount) || 0;

      if (k3WeightDiff > 0) {
        const billNoK3Issue = `${mainBillNo}-K3-DED`;
        const k3IssueItem: IKarigarVoucherItem = {
          tagNo: billNoK3Issue,
          itemName: `Polish Loss / Diff Deducted (${normalizedItems.map((i) => i.itemName).join(", ")})`,
          category: "Polishing & Finishing",
          stamp: stamp || "22K",
          grossWeight: k3WeightDiff,
          netWeight: k3WeightDiff,
          lessWeight: 0,
          tunch: 100,
          wastage: 0,
          fineGold: k3WeightDiff,
          rate: 0,
          labour: 0,
          calcOn: "Wt",
          total: 0,
          pieces: 0,
          remarks: `Stage 3 Polishing Difference Deducted: Incoming ${k3IncomingWt}g - Finished ${k3NewTotalWt}g = ${k3WeightDiff}g deducted from ${k3Doc.name}`,
        };

        const k3CurrentBal = k3Doc.fineGoldBalance || 0;
        const vchK3Issue = new KarigarVoucher({
          voucherType: "ISSUE",
          series: "STK ISSUE M",
          billNo: billNoK3Issue,
          date: voucherDate,
          karigarId: k3Doc._id.toString(),
          karigarName: k3Doc.name,
          groupName: "KARIGAR",
          isFinalVoucher: true,
          narration: `Stage 3 Polishing Difference Deducted: ${k3WeightDiff}g deducted from ${k3Doc.name} (${k3IncomingWt}g in -> ${k3NewTotalWt}g out)`,
          items: [k3IssueItem],
          totalGrossWeight: k3WeightDiff,
          totalLessWeight: 0,
          totalNetWeight: k3WeightDiff,
          totalFineGold: k3WeightDiff,
          totalLabour: 0,
          totalAmount: 0,
          lastBalance: k3CurrentBal,
          netBalance: k3CurrentBal + k3WeightDiff,
        });
        const savedVchK3Issue = await vchK3Issue.save();
        createdVouchers.karigar3Issue = savedVchK3Issue;

        await LedgerEntry.create({
          date: voucherDate,
          voucher: billNoK3Issue,
          vno: billNoK3Issue,
          party: k3Doc.name,
          partyId: k3Doc._id.toString(),
          account: "FINE GOLD ISSUE A/C",
          particulars: `Issue Voucher ${billNoK3Issue} — Polish Loss / Difference Deducted (${k3WeightDiff}g debited from ${k3Doc.name})`,
          debit: k3WeightDiff,
          credit: 0,
          balance: k3CurrentBal + k3WeightDiff,
          voucherType: "Fine Gold Issue",
          items: [k3IssueItem],
        });

        try {
          await LedgerService.recordTransaction({
            tenantId: k3Doc.tenantId || "default-tenant",
            module: "KARIGAR",
            subModule: "STAGE3_POLISH_DIFF_DEDUCTED",
            transactionType: "KARIGAR_ISSUE",
            transactionDate: safeDateObj,
            dateStr: voucherDate,
            referenceType: "KARIGAR_VOUCHER",
            referenceId: String(savedVchK3Issue._id),
            referenceNumber: billNoK3Issue,
            partyType: "Karigar",
            partyId: k3Doc._id.toString(),
            partyName: k3Doc.name,
            grossWeight: k3WeightDiff,
            netWeight: k3WeightDiff,
            fineWeight: k3WeightDiff,
            outFineWeight: k3WeightDiff,
            outWeight: k3WeightDiff,
            totalAmount: 0,
            performedBy: "System Admin",
            notes: `Stage 3 Polish Diff Deducted: ${k3WeightDiff}g debited from ${k3Doc.name}`,
          });
        } catch (e3iss) {
          console.warn("[Multi-Karigar Stage 3 Issue Ledger Warn]", e3iss);
        }
      }

      if (k3GrossLabFine > 0 || k3WeightDiff === 0) {
        const billNoK3Receive = `${mainBillNo}-K3-WRK`;
        const k3ReceiveItem: IKarigarVoucherItem = {
          tagNo: billNoK3Receive,
          itemName: `Polish Labour Work Credit (${normalizedItems.map((i) => i.itemName).join(", ")})`,
          category: "Polishing & Finishing",
          stamp: stamp || "22K",
          grossWeight: k3ItemWt,
          netWeight: k3ItemWt,
          lessWeight: 0,
          tunch: 100,
          wastage: 0,
          fineGold: k3GrossLabFine,
          rate: 0,
          labour: k3LabPercent,
          calcOn: "%",
          total: k3LabourCash,
          pieces: 0,
          remarks: `Stage 3 Polish Labour Work Credited: ${k3NewTotalWt}g finished @ ${k3LabPercent}% = ${k3GrossLabFine}g (${(k3GrossLabFine * 1000).toFixed(0)}mg) Fine Gold credited to ${k3Doc.name}`,
        };

        const postIssueBal = (k3Doc.fineGoldBalance || 0) + k3WeightDiff;
        const vchK3Receive = new KarigarVoucher({
          voucherType: "RECEIVE",
          series: "STK RECEIVE M",
          billNo: billNoK3Receive,
          date: voucherDate,
          karigarId: k3Doc._id.toString(),
          karigarName: k3Doc.name,
          groupName: "KARIGAR",
          isFinalVoucher: true,
          narration: `Stage 3 Polish Labour Work Credited: ${k3GrossLabFine}g Fine Gold credited to ${k3Doc.name}`,
          items: [k3ReceiveItem],
          totalGrossWeight: k3ItemWt,
          totalLessWeight: 0,
          totalNetWeight: k3ItemWt,
          totalFineGold: k3GrossLabFine,
          totalLabour: k3LabPercent,
          totalAmount: k3LabourCash,
          lastBalance: postIssueBal,
          netBalance: postIssueBal - k3GrossLabFine,
        });
        const savedVchK3Receive = await vchK3Receive.save();
        createdVouchers.karigar3Receive = savedVchK3Receive;
        createdVouchers.karigar3 = savedVchK3Receive;

        await LedgerEntry.create({
          date: voucherDate,
          voucher: billNoK3Receive,
          vno: billNoK3Receive,
          party: k3Doc.name,
          partyId: k3Doc._id.toString(),
          account: "FINE GOLD RECEIVE A/C",
          particulars: `Receive Voucher ${billNoK3Receive} — Polish Labour Work (${k3GrossLabFine}g credited to ${k3Doc.name})`,
          debit: 0,
          credit: k3GrossLabFine,
          balance: postIssueBal - k3GrossLabFine,
          voucherType: "Fine Gold Receive",
          items: [k3ReceiveItem],
        });

        try {
          await LedgerService.recordTransaction({
            tenantId: k3Doc.tenantId || "default-tenant",
            module: "KARIGAR",
            subModule: "STAGE3_POLISH_LABOUR_CREDIT",
            transactionType: "KARIGAR_RECEIVE",
            transactionDate: safeDateObj,
            dateStr: voucherDate,
            referenceType: "KARIGAR_VOUCHER",
            referenceId: String(savedVchK3Receive._id),
            referenceNumber: billNoK3Receive,
            partyType: "Karigar",
            partyId: k3Doc._id.toString(),
            partyName: k3Doc.name,
            grossWeight: k3ItemWt,
            netWeight: k3ItemWt,
            fineWeight: k3GrossLabFine,
            inFineWeight: k3GrossLabFine,
            inWeight: k3ItemWt,
            totalAmount: k3LabourCash,
            performedBy: "System Admin",
            notes: `Stage 3 Polish Labour Work: ${k3GrossLabFine}g credited to ${k3Doc.name}`,
          });
        } catch (e3rec) {
          console.warn("[Multi-Karigar Stage 3 Receive Ledger Warn]", e3rec);
        }
      }

      if (k3WeightDiff > 0) {
        k3Doc.goldIssued = (k3Doc.goldIssued || 0) + k3WeightDiff;
      }
      if (k3GrossLabFine > 0) {
        k3Doc.goldReturned = (k3Doc.goldReturned || 0) + k3GrossLabFine;
      }
      const netK3FineDelta = k3WeightDiff - k3GrossLabFine;
      k3Doc.fineGoldBalance = (k3Doc.fineGoldBalance || 0) + netK3FineDelta;
      k3Doc.fineGoldKhata = (k3Doc.fineGoldKhata || 0) + netK3FineDelta;
      if (k3LabourCash > 0) {
        k3Doc.cashBalance = (k3Doc.cashBalance || 0) + k3LabourCash;
      }
      await k3Doc.save();
    }

    // ----------------------------------------------------
    // INWARD FINISHED ITEMS TO INVENTORY (TUNCH-WISE LOTS):
    // ----------------------------------------------------
    const initialLotCount = await InventoryLot.countDocuments();
    const createdLots = [];

    for (let i = 0; i < normalizedItems.length; i++) {
      const item = normalizedItems[i];
      const itemGross = item.grossWeight > 0 ? item.grossWeight : (item.baseGoldWeight + (item.stoneWeight || 0));
      const itemLess = item.stoneWeight || 0;
      const itemNet = item.netWeight > 0 ? item.netWeight : Math.max(0, itemGross - itemLess);
      const itemEffTouch = item.effectiveTouch > 0 ? item.effectiveTouch : (item.tunch || 91.6);
      const itemPureFine = parseFloat(((itemNet * itemEffTouch) / 100).toFixed(3));
      const itemPcs = item.pieces || 1;

      const lotNo = `LOT-REC-${202600 + initialLotCount + i + 1}`;

      const newLot = await InventoryLot.create({
        lot: lotNo,
        sku: lotNo,
        barcode: lotNo,
        itemName: item.itemName,
        category: item.category || category || "Gold Jewellery",
        metal: `Gold ${item.stamp || "22K"}`,
        purity: `${itemEffTouch}% (${item.stamp || "22K"})`,
        stamp: item.stamp || "22K",
        tunch: itemEffTouch,
        wstg: item.labWastage || 0,
        weight: 0,
        grossWeight: 0,
        lessWeight: itemLess,
        currentNetWeight: 0,
        currentGrossWeight: 0,
        pieces: 0,
        availableQuantity: 0,
        openingQuantity: itemPcs,
        openingGrossWeight: itemGross,
        openingNetWeight: itemNet,
        goldFineWeight: 0,
        ratePerGram: 0,
        labourRate: Number(karigar3?.labourCashAmount) || 0,
        labourOn: "Wt",
        currentStockValue: 0,
        openingValue: 0,
        warehouse: destinationVault || "HQ Vault",
        supplier: `Multi-Karigar Pipeline (${k1Doc.name}${k2Doc ? ` -> ${k2Doc.name}` : ""}${k3Doc ? ` -> ${k3Doc.name}` : ""})`,
        status: "In Stock",
        remark: `Multi-Stage Karigar Production: ${item.itemName} (${item.stamp || "22K"}, ${itemEffTouch}% Tunch, ${itemGross}g) from K1: ${k1Doc.name}${k2Doc ? ` -> ${k2Doc.name}` : ""}${k3Doc ? ` -> ${k3Doc.name}` : ""}`,
      });

      try {
        await InventoryService.recordMovement({
          tenantId: newLot.tenantId || "default-tenant",
          productId: String(newLot._id),
          movementType: "PRODUCTION_IN",
          referenceType: "KARIGAR_VOUCHER",
          referenceId: mainBillNo || billNoK1,
          quantity: itemPcs,
          grossWeight: itemGross,
          netWeight: itemNet,
          stoneWeight: itemLess,
          tunch: itemEffTouch,
          goldFineWeight: itemPureFine,
          rate: 0,
          totalValue: 0,
          locationId: newLot.locationId || "MAIN_VAULT",
          locationName: destinationVault || "HQ Vault",
          remarks: `Production inward: ${item.itemName} (${item.stamp || "22K"}, ${itemEffTouch}% Tunch)`,
          allowNegativeStock: true,
        });
      } catch (invMoveErr) {
        console.warn("[Inventory Movement Warning for Multi-Karigar Inward]", invMoveErr);
      }

      const refreshedLot = (await InventoryLot.findById(newLot._id)) || newLot;
      createdLots.push(refreshedLot);
    }

    // Mark any pending Stage 1 / Stage 2 vouchers for Karigar 1 as COMPLETED so they are never picked up again
    if (k1Doc) {
      await KarigarVoucher.updateMany(
        {
          karigarId: k1Doc._id.toString(),
          isPendingStage: true,
        },
        {
          $set: {
            isPendingStage: false,
            stageStatus: "COMPLETED",
            isFinalVoucher: true,
          },
        }
      );
    }

    res.status(201).json({
      success: true,
      message: `Successfully produced ${normalizedItems.length} item(s) (${normalizedItems.map((i) => `${i.itemName} ${i.grossWeight}g @ ${i.tunch}T`).join(", ")})! Credited K1 (${totalK1FineGold}g Fine)${k2Doc ? `, K2 (+${totalK2ExtraWt}g Stone)` : ""}${k3Doc ? `, K3 (${(k3LabourFine * 1000).toFixed(0)}mg Polish Lab)` : ""}. Added tunch-wise to Inventory ready for sale!`,
      lot: createdLots[0] || null,
      lots: createdLots,
      vouchers: createdVouchers,
    });
  } catch (error) {
    console.error("[createMultiKarigarProductionSettle Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};

// Karigar Register & Stock Report
export const getKarigarRegisterReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { party, type, fromDate, toDate, stamp } = req.query;

    const activeKarigars = await Karigar.find().lean();
    if (activeKarigars.length === 0) {
      res.json({
        rows: [],
        summary: {
          grWtGold: 0,
          ntWtGold: 0,
          diaWeight: 0,
          diaPc: 0,
          goldFineBalance: 0,
          totalIssuedFine: 0,
          totalReceivedFine: 0,
        },
      });
      return;
    }

    const validKarigarNames = new Set(activeKarigars.map((k) => k.name.trim().toLowerCase()));
    const validKarigarIds = new Set(activeKarigars.map((k) => k._id.toString()));
    const validKarigarCodes = new Set(activeKarigars.map((k) => k.code?.trim().toLowerCase()).filter(Boolean));

    const query: any = {};
    if (party && party !== "ALL") {
      query.karigarName = party;
    }
    if (type && type !== "ALL") {
      if (type === "I") query.voucherType = "ISSUE";
      if (type === "R") query.voucherType = "RECEIVE";
    }
    if (fromDate || toDate) {
      query.date = {};
      if (fromDate) query.date.$gte = String(fromDate);
      if (toDate) query.date.$lte = String(toDate);
    }

    const vouchers = await KarigarVoucher.find(query).sort({ date: 1, createdAt: 1 }).lean();

    const validVouchers = vouchers.filter((vch) => {
      const nameMatch = vch.karigarName && validKarigarNames.has(vch.karigarName.trim().toLowerCase());
      const idMatch = vch.karigarId && validKarigarIds.has(vch.karigarId.toString());
      const codeMatch = vch.karigarId && validKarigarCodes.has(vch.karigarId.toString().trim().toLowerCase());
      return nameMatch || idMatch || codeMatch;
    });

    // Flatten line items into register rows
    const registerRows: any[] = [];

    let totalIssuedGross = 0;
    let totalReceivedGross = 0;
    let totalIssuedNet = 0;
    let totalReceivedNet = 0;
    let totalIssuedDiaWt = 0;
    let totalReceivedDiaWt = 0;
    let totalIssuedDiaPcs = 0;
    let totalReceivedDiaPcs = 0;
    let totalIssuedFine = 0;
    let totalReceivedFine = 0;

    validVouchers.forEach((vch) => {
      const isIssue = vch.voucherType === "ISSUE";
      const sign = isIssue ? 1 : -1;

      vch.items.forEach((item) => {
        if (stamp && stamp !== "ALL" && item.stamp !== stamp) {
          return;
        }

        const gr = (item.grossWeight || 0) * sign;
        const less = (item.lessWeight || 0) * sign;
        const wt = (item.netWeight || 0) * sign;
        const diaWt = (item.diamondWeight || 0) * sign;
        const pcs = (item.pieces || 0) * sign;

        const liveTunch = Number(item.tunch) > 0
          ? Number(item.tunch)
          : parsePurityValue(item.stamp || vch.series, item.itemName);

        let fine = 0;
        if (item.fineGold && item.fineGold !== 0) {
          fine = item.fineGold * sign;
        } else if (wt !== 0) {
          fine = parseFloat(((wt * (liveTunch + (item.wastage || 0))) / 100).toFixed(3));
        }

        if (isIssue) {
          totalIssuedGross += item.grossWeight || 0;
          totalIssuedNet += item.netWeight || 0;
          totalIssuedDiaWt += item.diamondWeight || 0;
          totalIssuedDiaPcs += item.pieces || 0;
          totalIssuedFine += Math.abs(fine);
        } else {
          totalReceivedGross += item.grossWeight || 0;
          totalReceivedNet += item.netWeight || 0;
          totalReceivedDiaWt += item.diamondWeight || 0;
          totalReceivedDiaPcs += item.pieces || 0;
          totalReceivedFine += Math.abs(fine);
        }

        registerRows.push({
          date: vch.date,
          type: isIssue ? "I" : "R",
          refNo: vch.billNo,
          party: vch.karigarName,
          itemName: item.itemName,
          stamp: item.stamp || `${liveTunch}%`,
          tagNo: item.tagNo,
          remarks: item.remarks,
          pc: pcs,
          grWt: gr,
          less: less,
          wt: wt,
          diaWt: diaWt,
          tunch: liveTunch,
          wstg: item.wastage || 0,
          lbr: item.labour || 0,
          fine: fine,
          total: item.total || 0,
        });
      });
    });

    const jobQuery: any = {};
    if (party && party !== "ALL") {
      jobQuery.$or = [
        { karigarName: party },
        { karigar2Name: party },
        { karigar3Name: party }
      ];
    }
    if (fromDate || toDate) {
      jobQuery.issueDate = {};
      if (fromDate) jobQuery.issueDate.$gte = String(fromDate);
      if (toDate) jobQuery.issueDate.$lte = String(toDate);
    }

    const jobworks = await Jobwork.find(jobQuery).sort({ issueDate: 1, createdAt: 1 }).lean();

    jobworks.forEach((job) => {
      const issuedFine = job.pureGoldIssued || job.fineGoldIssued || 0;
      const issueTouch = job.touchPurity || ((job.pureGoldIssued || 0) > 0 || (job.itemName || "").toLowerCase().includes("fine") ? 99.9 : parsePurityValue(job.targetPurity, job.itemName));
      const issueGross = job.grossWeight || issuedFine;

      if (issuedFine > 0 && (type === "ALL" || type === "I")) {
        if (!stamp || stamp === "ALL" || (job.targetPurity && String(job.targetPurity).includes(String(stamp)))) {
          totalIssuedGross += issueGross;
          totalIssuedNet += issueGross;
          totalIssuedFine += issuedFine;

          registerRows.push({
            date: job.issueDate || ((job as any).createdAt ? new Date((job as any).createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]),
            type: "I",
            refNo: job.jobNo,
            party: job.karigarName,
            itemName: job.itemName,
            stamp: job.targetPurity || `${issueTouch}%`,
            tagNo: job.sourceLotId || "",
            remarks: job.karigar1Instruction || `Jobwork Issue #${job.jobNo}`,
            pc: job.pieces || 1,
            grWt: issueGross,
            less: 0,
            wt: issueGross,
            diaWt: 0,
            tunch: issueTouch,
            wstg: 0,
            lbr: 0,
            fine: issuedFine,
            total: 0,
          });
        }
      }

      const lastChallan = job.stageChallans && job.stageChallans.length > 0 ? job.stageChallans[job.stageChallans.length - 1] : null;
      const retNet = job.netWeight || (lastChallan ? lastChallan.netWeightSent : (job.stage3MetalAdded || job.stage2MetalAdded || job.stage1MetalAdded || 0));
      const retTouch = job.touchPurity || (lastChallan ? lastChallan.touchPurity : parsePurityValue(job.targetPurity, job.itemName));
      const retFine = job.fineGoldReturned || (retNet > 0 ? parseFloat(((retNet * retTouch) / 100).toFixed(3)) : 0);

      const activeKarigarName = job.karigar3Name || job.karigar2Name || job.karigarName;

      if (retFine > 0 && (type === "ALL" || type === "R")) {
        const gr = job.grossWeight || retNet;
        const less = job.lessWeight || 0;
        const net = retNet;

        totalReceivedGross += gr;
        totalReceivedNet += net;
        totalReceivedFine += retFine;

        registerRows.push({
          date: job.returnDate || job.issueDate,
          type: "R",
          refNo: job.jobNo,
          party: activeKarigarName,
          itemName: job.itemName,
          stamp: retTouch ? `${retTouch}%` : (job.targetPurity || "22K"),
          tagNo: job.savedLotId || "",
          remarks: job.status === "Completed & Restocked" ? "Finished item restocked to vault" : `Stage Return (${net}g @ ${retTouch}%)`,
          pc: -(job.pieces || 1),
          grWt: -gr,
          less: -less,
          wt: -net,
          diaWt: 0,
          tunch: retTouch,
          wstg: job.wastage || 0,
          lbr: job.labourPercentage || 0,
          fine: -retFine,
          total: 0,
        });
      }
    });

    // Also include KarigarMetalLedger entries (Settle Khata, Restocks, Handovers)
    try {
      const KarigarMetalLedger = (await import("../models/KarigarMetalLedger")).default;
      const metalLedgerQuery: any = {};
      if (party && party !== "ALL") {
        metalLedgerQuery.karigarName = party;
      }
      if (fromDate || toDate) {
        metalLedgerQuery.createdAt = {};
        if (fromDate) metalLedgerQuery.createdAt.$gte = new Date(String(fromDate));
        if (toDate) metalLedgerQuery.createdAt.$lte = new Date(String(toDate));
      }

      const metalLedgers = await KarigarMetalLedger.find(metalLedgerQuery).sort({ createdAt: 1 }).lean();
      const existingRefNos = new Set(registerRows.map((r) => r.refNo));

      metalLedgers.forEach((m: any) => {
        const isIssue = m.direction === "DEBIT" || m.transactionType === "ISSUE_TO_KARIGAR" || m.transactionType === "HANDOVER_TO_KARIGAR";
        const isReceive = m.direction === "CREDIT" || m.transactionType === "HANDOVER_FROM_KARIGAR" || m.transactionType === "VAULT_RECEIPT" || m.transactionType === "KARIGAR_RESTOCK";

        if (type !== "ALL" && ((type === "I" && !isIssue) || (type === "R" && isIssue))) {
          return;
        }
        if (m.voucherNo && existingRefNos.has(m.voucherNo)) return;

        const liveTunch = m.tunch > 0 ? parsePurityValue(m.tunch) : parsePurityValue(m.description, m.itemName);

        let rawWt = m.grossWeight || 0;
        if (!rawWt && m.fineWeight && liveTunch > 0) {
          rawWt = parseFloat(((m.fineWeight * 100) / liveTunch).toFixed(3));
        }
        if (!rawWt && m.quantity) {
          rawWt = Math.abs(m.quantity);
        }

        const absWt = Math.abs(rawWt);
        const gr = isIssue ? absWt : -absWt;
        const wt = gr;

        let absFine = 0;
        if (m.fineWeight !== undefined && m.fineWeight !== 0) {
          absFine = Math.abs(m.fineWeight);
        } else if (absWt > 0 && liveTunch > 0) {
          absFine = parseFloat(((absWt * liveTunch) / 100).toFixed(3));
        }

        const fine = isIssue ? absFine : -absFine;

        if (isIssue) {
          totalIssuedGross += absWt;
          totalIssuedNet += absWt;
          totalIssuedFine += absFine;
        } else {
          totalReceivedGross += absWt;
          totalReceivedNet += absWt;
          totalReceivedFine += absFine;
        }

        registerRows.push({
          date: (m.createdAt ? new Date(m.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]),
          type: isIssue ? "I" : "R",
          refNo: m.voucherNo || m.jobNumber || "ML-001",
          party: m.karigarName,
          itemName: m.description || "Karigar Metal Transaction",
          stamp: `${liveTunch}%`,
          tagNo: "",
          remarks: m.description,
          pc: isIssue ? 1 : -1,
          grWt: gr,
          less: 0,
          wt: wt,
          diaWt: 0,
          tunch: liveTunch,
          wstg: 0,
          lbr: 0,
          fine: fine,
          total: 0,
        });
      });
    } catch (mLedgerErr) {
      console.warn("[getKarigarRegisterReport MetalLedger Warning]", mLedgerErr);
    }

    const netFineBal = totalIssuedFine - totalReceivedFine;

    const summary = {
      grWtGold: totalIssuedGross - totalReceivedGross,
      ntWtGold: totalIssuedNet - totalReceivedNet,
      diaWeight: totalIssuedDiaWt - totalReceivedDiaWt,
      diaPc: totalIssuedDiaPcs - totalReceivedDiaPcs,
      goldFineBalance: netFineBal,
      totalIssuedFine,
      totalReceivedFine,
      metalAdded: netFineBal < 0 ? Math.abs(netFineBal) : 0,
      metalLeft: netFineBal > 0 ? netFineBal : 0,
    };

    res.json({
      rows: registerRows,
      summary,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const deleteVoucher = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let deleted = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      deleted = await KarigarVoucher.findByIdAndDelete(id);
    }
    if (!deleted) {
      deleted = await KarigarVoucher.findOneAndDelete({ billNo: id });
    }

    if (deleted) {
      const billNo = deleted.billNo;
      const bRegex = new RegExp(billNo.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&"), "i");

      await LedgerEntry.deleteMany({
        $or: [
          { voucher: billNo },
          { vno: billNo },
          { referenceNo: billNo },
          { voucher: bRegex },
        ],
      });

      await UniversalLedgerEntry.deleteMany({
        $or: [
          { referenceId: String(deleted._id) },
          { referenceId: billNo },
          { referenceNumber: billNo },
          { referenceNumber: bRegex },
        ],
      });

      try {
        const StockMovement = (await import("../models/StockMovement")).default;
        await StockMovement.deleteMany({
          $or: [{ referenceId: billNo }, { referenceId: bRegex }],
        });

        const KarigarMetalLedger = (await import("../models/KarigarMetalLedger")).default;
        await KarigarMetalLedger.deleteMany({
          $or: [{ voucherNo: billNo }, { voucherNo: bRegex }],
        });

        // 1. If this was a RECEIVE voucher, remove the inventory lots created from it
        if (deleted.voucherType === "RECEIVE") {
          await InventoryLot.deleteMany({
            $or: [{ supplier: bRegex }, { remark: bRegex }],
          });
        }

        // 2. If this was an ISSUE voucher, restore the issued weights back to original inventory lots
        if (deleted.voucherType === "ISSUE") {
          const itemsToRestock = (Array.isArray(deleted.items) && deleted.items.length > 0)
            ? deleted.items
            : [
              {
                sourceLotId: "",
                tagNo: "",
                itemName: "Gold Metal",
                stamp: "24K",
                grossWeight: deleted.totalGrossWeight || deleted.totalNetWeight || deleted.totalFineGold || 0,
                netWeight: deleted.totalNetWeight || deleted.totalFineGold || 0,
                pieces: deleted.totalDiamondPcs || 0,
                tunch: 100,
              }
            ];

          for (const it of itemsToRestock) {
            const lotRef = it.sourceLotId || it.tagNo;
            let targetLot = null;
            if (lotRef) {
              try {
                targetLot = await InventoryLot.findById(lotRef);
              } catch (_) {}
              if (!targetLot) {
                targetLot = await InventoryLot.findOne({
                  $or: [{ lot: lotRef }, { sku: lotRef }, { barcode: lotRef }],
                });
              }
            }
            if (!targetLot && it.itemName) {
              targetLot = await InventoryLot.findOne({
                itemName: it.itemName,
              });
            }

            const issueGross = Number(it.grossWeight) || 0;
            const issueNet = Number(it.netWeight) || issueGross;
            const issuePcs = Number(it.pieces) || 0;

            if (targetLot) {
              try {
                await InventoryService.recordMovement({
                  tenantId: targetLot.tenantId || "default-tenant",
                  productId: String(targetLot._id),
                  movementType: "KARIGAR_RESTOCK",
                  referenceType: "KARIGAR_VOUCHER_DELETED",
                  referenceId: billNo,
                  quantity: issuePcs,
                  grossWeight: issueGross,
                  netWeight: issueNet,
                  rate: targetLot.ratePerGram || 0,
                  totalValue: (targetLot.ratePerGram || 0) * issueNet,
                  locationId: targetLot.locationId || "MAIN_VAULT",
                  locationName: targetLot.warehouse || "HQ Vault",
                  remarks: `Restocked on deletion of Karigar Issue Voucher ${billNo}`,
                  allowNegativeStock: true,
                });
              } catch (invErr) {
                console.warn("[deleteVoucher Inventory Movement Warning]", invErr);
                targetLot.currentNetWeight = (targetLot.currentNetWeight || 0) + issueNet;
                targetLot.currentGrossWeight = (targetLot.currentGrossWeight || 0) + issueGross;
                if (issuePcs > 0) {
                  targetLot.availableQuantity = (targetLot.availableQuantity || 0) + issuePcs;
                }
                targetLot.status = "In Stock";
                await targetLot.save();
              }
            } else if (issueNet > 0 || issueGross > 0) {
              try {
                const restockLot = new InventoryLot({
                  lot: `LOT-RESTOCK-${Date.now().toString().slice(-6)}`,
                  itemName: it.itemName || "Gold Item",
                  itemGroup: "GOLD",
                  category: "RAW_GOLD",
                  stamp: it.stamp || "24K",
                  purity: Number(it.tunch) || 99.9,
                  currentGrossWeight: issueGross,
                  currentNetWeight: issueNet,
                  availableQuantity: issuePcs || 1,
                  status: "In Stock",
                  source: "KARIGAR_RESTOCK",
                  remark: `Restocked from Deleted Karigar Issue Voucher ${billNo}`,
                });
                await restockLot.save();
              } catch (lotErr) {
                console.warn("[deleteVoucher Lot Creation Warning]", lotErr);
              }
            }
          }
        }
      } catch (subErr) {
        console.warn("[deleteVoucher Cascade Warning]", subErr);
      }

      // Recalculate Karigar Balances
      if (deleted.karigarId || deleted.karigarName) {
        const karigar = (await Karigar.findById(deleted.karigarId)) || (await Karigar.findOne({ name: deleted.karigarName }));
        if (karigar) {
          const allVouchers = await KarigarVoucher.find({
            $or: [{ karigarId: karigar._id.toString() }, { karigarName: karigar.name }],
          });

          let fineGoldBalance = 0;
          let diamondBalance = 0;
          let diamondPcs = 0;
          let goldIssued = 0;
          let goldReturned = 0;

          allVouchers.forEach((vch) => {
            if (vch.voucherType === "ISSUE") {
              fineGoldBalance += vch.totalFineGold || 0;
              diamondBalance += vch.totalDiamondWeight || 0;
              diamondPcs += vch.totalDiamondPcs || 0;
              goldIssued += vch.totalFineGold || 0;
            } else if (vch.voucherType === "RECEIVE") {
              fineGoldBalance -= vch.totalFineGold || 0;
              diamondBalance = Math.max(0, diamondBalance - (vch.totalDiamondWeight || 0));
              diamondPcs = Math.max(0, diamondPcs - (vch.totalDiamondPcs || 0));
              goldReturned += vch.totalFineGold || 0;
            }
          });

          karigar.fineGoldBalance = fineGoldBalance;
          karigar.diamondBalance = diamondBalance;
          karigar.diamondPcs = diamondPcs;
          karigar.goldIssued = goldIssued;
          karigar.goldReturned = goldReturned;
          await karigar.save();
        }
      }
    }

    res.json({ message: "Voucher deleted successfully", deleted });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

