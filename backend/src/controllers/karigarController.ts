import { Request, Response } from "express";
import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import Jobwork from "../models/Jobwork";

export const getKarigars = async (req: Request, res: Response): Promise<void> => {
  try {
    const karigars = await Karigar.find().sort({ createdAt: -1 }).lean();
    res.json(karigars);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.body.fineGoldBalance && req.body.openingFineGold) {
      req.body.fineGoldBalance = Number(req.body.openingFineGold) || 0;
    }
    if (!req.body.cashBalance && req.body.openingCash) {
      req.body.cashBalance = Number(req.body.openingCash) || 0;
    }
    const karigar = new Karigar(req.body);
    const saved = await karigar.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const updated = await Karigar.findByIdAndUpdate(id, req.body, { new: true });
    if (!updated) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await Karigar.findByIdAndDelete(id);
    res.json({ message: "Karigar deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Get Karigar/Sub-Supplier Fine Metal & Cash Ledger Statement
export const getKarigarLedger = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const karigar = await Karigar.findById(id).lean();
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const searchName = karigar.name;
    const entries = await LedgerEntry.find({
      $or: [{ party: searchName }, { account: searchName }],
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      karigar,
      entries,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Live Work-in-Progress (WIP) Summary across Karigars & Sub-Suppliers
export const getKarigarWipSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const activeJobs = await Jobwork.find({ status: "Issued / In Production" }).lean();
    const karigars = await Karigar.find().lean();

    const summaryMap: Record<string, { karigarName: string; isSubSupplier: boolean; jobCount: number; fineGoldIssued: number }> = {};

    karigars.forEach((k) => {
      summaryMap[k._id.toString()] = {
        karigarName: k.name,
        isSubSupplier: k.isSubSupplier || false,
        jobCount: 0,
        fineGoldIssued: 0,
      };
    });

    activeJobs.forEach((job) => {
      const kId = job.karigarId;
      if (summaryMap[kId]) {
        summaryMap[kId].jobCount += 1;
        summaryMap[kId].fineGoldIssued += job.fineGoldIssued || 0;
      }
    });

    res.json(Object.values(summaryMap));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// Dedicated Isolated Karigar Profile & Complete History Data
export const getKarigarProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let query: any = { _id: id };
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      query = { $or: [{ code: id }, { username: id }, { name: id }] };
    }

    const karigar = await Karigar.findOne(query).lean();
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const kId = karigar._id.toString();
    const kName = karigar.name;
    const kCode = karigar.code;

    const KarigarVoucher = (await import("../models/KarigarVoucher")).default;

    // Fetch ONLY this Karigar's vouchers (isolated)
    const vouchers = await KarigarVoucher.find({
      $or: [{ karigarId: kId }, { karigarId: kCode }, { karigarName: kName }],
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    // Fetch ONLY this Karigar's jobworks (isolated)
    const jobworks = await Jobwork.find({
      $or: [
        { karigarId: kId },
        { karigarId: kCode },
        { karigarName: kName },
        { karigar2Id: kId },
        { karigar2Name: kName },
        { karigar3Id: kId },
        { karigar3Name: kName },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    // Fetch ONLY this Karigar's ledger entries (isolated)
    const ledgerEntries = await LedgerEntry.find({
      $or: [{ party: kName }, { account: kName }],
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    // Calculate isolated Karigar Register Rows & Totals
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
      karigar,
      vouchers,
      jobworks,
      ledgerEntries,
      registerRows,
      summary,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

