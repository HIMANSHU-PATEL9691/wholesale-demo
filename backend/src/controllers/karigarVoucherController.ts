import { Request, Response } from "express";
import KarigarVoucher, { IKarigarVoucherItem } from "../models/KarigarVoucher";
import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import InventoryLot from "../models/InventoryLot";

export const getVouchers = async (req: Request, res: Response): Promise<void> => {
  try {
    const { karigarId, voucherType, party } = req.query;
    const query: any = {};
    if (karigarId) query.karigarId = karigarId;
    if (voucherType) query.voucherType = voucherType;
    if (party) query.karigarName = party;

    const vouchers = await KarigarVoucher.find(query).sort({ createdAt: -1 }).lean();
    res.json(vouchers);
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
      karigar = await Karigar.findById(karigarId);
    }
    if (!karigar && karigarName) {
      karigar = await Karigar.findOne({ name: karigarName });
    }

    const partyName = karigar ? karigar.name : karigarName;
    const kId = karigar ? karigar._id.toString() : karigarId || "KRG-GEN";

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
      account: "FINE GOLD ISSUE A/C",
      particulars: `Issue Voucher ${finalBillNo} — Issued ${totalFineGold.toFixed(3)}g Fine Gold & ${totalDiamondWeight} ct Diamonds`,
      debit: totalFineGold,
      credit: 0,
      balance: netBalance,
      voucherType: "Fine Gold Issue",
    });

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
      karigar = await Karigar.findById(karigarId);
    }
    if (!karigar && karigarName) {
      karigar = await Karigar.findOne({ name: karigarName });
    }

    const partyName = karigar ? karigar.name : karigarName;
    const kId = karigar ? karigar._id.toString() : karigarId || "KRG-GEN";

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
        await InventoryLot.create({
          lot: lotNo,
          itemName: it.itemName,
          metal: `Gold ${it.stamp || "22K"}`,
          purity: `${it.tunch || 91.6}% (${it.stamp || "22K"})`,
          tunch: it.tunch || 91.6,
          weight: it.netWeight,
          grossWeight: it.grossWeight,
          lessWeight: it.lessWeight,
          pieces: it.pieces || 1,
          warehouse: "HQ Vault",
          supplier: `Karigar Receive (${partyName} — ${finalBillNo})`,
          status: "In Vault",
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

    vouchers.forEach((vch) => {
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
        const fine = (item.fineGold || 0) * sign;

        if (isIssue) {
          totalIssuedGross += item.grossWeight || 0;
          totalIssuedNet += item.netWeight || 0;
          totalIssuedDiaWt += item.diamondWeight || 0;
          totalIssuedDiaPcs += item.pieces || 0;
          totalIssuedFine += item.fineGold || 0;
        } else {
          totalReceivedGross += item.grossWeight || 0;
          totalReceivedNet += item.netWeight || 0;
          totalReceivedDiaWt += item.diamondWeight || 0;
          totalReceivedDiaPcs += item.pieces || 0;
          totalReceivedFine += item.fineGold || 0;
        }

        registerRows.push({
          date: vch.date,
          type: isIssue ? "I" : "R",
          refNo: vch.billNo,
          party: vch.karigarName,
          itemName: item.itemName,
          stamp: item.stamp,
          tagNo: item.tagNo,
          remarks: item.remarks,
          pc: pcs,
          grWt: gr,
          less: less,
          wt: wt,
          diaWt: diaWt,
          tunch: item.tunch,
          wstg: item.wastage,
          lbr: item.labour,
          fine: fine,
          total: item.total || 0,
        });
      });
    });

    const summary = {
      grWtGold: totalIssuedGross - totalReceivedGross,
      ntWtGold: totalIssuedNet - totalReceivedNet,
      diaWeight: totalIssuedDiaWt - totalReceivedDiaWt,
      diaPc: totalIssuedDiaPcs - totalReceivedDiaPcs,
      goldFineBalance: totalIssuedFine - totalReceivedFine,
      totalIssuedFine,
      totalReceivedFine,
    };

    res.json({
      rows: registerRows,
      summary,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
