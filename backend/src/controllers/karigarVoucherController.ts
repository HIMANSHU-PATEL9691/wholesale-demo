import { Request, Response } from "express";
import KarigarVoucher, { IKarigarVoucherItem } from "../models/KarigarVoucher";
import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import InventoryLot from "../models/InventoryLot";
import Jobwork from "../models/Jobwork";
import { parsePurityValue } from "../utils/purityUtils";
import { LedgerService } from "../services/LedgerService";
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
      date = new Date().toISOString().split("T")[0],
      karigarId,
      karigarName,
      isFinalVoucher = true,
      narration = "",
      items = [],
    } = req.body;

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
        tagNo: item.tagNo || "",
        itemName: item.itemName || "Gold Item",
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
      date,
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

    // Ledger Entry for Debit
    await LedgerEntry.create({
      date,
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
        transactionDate: new Date(date),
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
      date = new Date().toISOString().split("T")[0],
      karigarId,
      karigarName,
      isFinalVoucher = true,
      narration = "",
      items = [],
    } = req.body;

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
      date,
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
    for (const it of processedItems) {
      if (it.netWeight && it.netWeight > 0) {
        const lotCount = await InventoryLot.countDocuments();
        const lotNo = `LOT-REC-${202600 + lotCount + 1}`;
        const fineWeight = it.fineGold !== undefined && Number(it.fineGold) > 0
          ? Number(it.fineGold)
          : parseFloat(((Number(it.netWeight) * (Number(it.tunch) || 91.6)) / 100).toFixed(3));

        await InventoryLot.create({
          lot: lotNo,
          itemName: it.itemName,
          category: "Gold Jewellery",
          metal: `Gold ${it.stamp || "22K"}`,
          purity: `${it.tunch || 91.6}% (${it.stamp || "22K"})`,
          stamp: it.stamp || "22K",
          tunch: it.tunch || 91.6,
          wstg: it.wastage || 0,
          weight: it.netWeight,
          grossWeight: it.grossWeight,
          lessWeight: it.lessWeight || 0,
          currentNetWeight: it.netWeight,
          currentGrossWeight: it.grossWeight,
          pieces: it.pieces || 1,
          availableQuantity: it.pieces || 1,
          goldFineWeight: fineWeight,
          warehouse: "HQ Vault",
          supplier: `Karigar Receive (${partyName} — ${finalBillNo})`,
          status: "In Stock",
          remark: `Received from Karigar ${partyName} via Voucher ${finalBillNo} (Tunch: ${it.tunch}%, Wstg: ${it.wastage}%)`,
        });
      }
    }

    // Ledger Entry for Credit
    await LedgerEntry.create({
      date,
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
      await LedgerEntry.deleteMany({
        $or: [{ voucher: billNo }, { vno: billNo }],
      });

      await UniversalLedgerEntry.deleteMany({
        $or: [
          { referenceId: String(deleted._id) },
          { referenceId: billNo },
          { referenceNumber: billNo },
        ],
      });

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

