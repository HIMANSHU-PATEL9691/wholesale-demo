import { Request, Response } from "express";
import { parsePurityValue } from "../utils/purityUtils";

import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import Jobwork from "../models/Jobwork";
import KarigarMetalLedger from "../models/KarigarMetalLedger";
import InventoryLot from "../models/InventoryLot";
import MetalRate from "../models/MetalRate";
import { InventoryService } from "../services/InventoryService";
import UniversalLedgerEntry from "../models/UniversalLedgerEntry";



export const computeKarigarLiveBalance = (karigar: any, vouchers: any[], jobworks: any[]) => {
  const kId = karigar._id.toString();
  const kName = karigar.name;
  const kCode = karigar.code;

  let totalIssuedFine = 0;
  let totalReceivedFine = 0;
  let totalIssuedGross = 0;
  let totalReceivedGross = 0;
  let totalIssuedNet = 0;
  let totalReceivedNet = 0;
  let totalIssuedDiaWt = 0;
  let totalReceivedDiaWt = 0;
  let totalIssuedDiaPcs = 0;
  let totalReceivedDiaPcs = 0;

  const registerRows: any[] = [];

  // 1. Process Vouchers (STK ISSUE M & STK RECEIVE M)
  const myVouchers = vouchers.filter((vch) =>
    vch.karigarId === kId || vch.karigarId === kCode || vch.karigarName === kName
  );

  myVouchers.forEach((vch) => {
    const isIssue = vch.voucherType === "ISSUE";
    const sign = isIssue ? 1 : -1;

    (vch.items || []).forEach((item: any) => {
      const gr = (item.grossWeight || 0) * sign;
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
        less: (item.lessWeight || 0) * sign,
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

  // 2. Process Multi-Stage Production Jobworks
  const myJobworks = jobworks.filter((job) =>
    (job.karigarId === kId || job.karigarId === kCode || job.karigarName === kName) ||
    (job.karigar2Id === kId || job.karigar2Name === kName) ||
    (job.karigar3Id === kId || job.karigar3Name === kName)
  );


  myJobworks.forEach((job) => {
    const isKarigar1 = (job.karigarId === kId || job.karigarId === kCode || job.karigarName === kName);
    const isKarigar2 = (job.karigar2Id === kId || job.karigar2Name === kName);
    const isKarigar3 = (job.karigar3Id === kId || job.karigar3Name === kName);

    // initialIssuedGross is the raw gross weight issued from inventory (e.g. 100g)
    const initialIssuedGross = Number(job.pureGoldIssued || job.grossWeight || job.fineGoldIssued || 0);
    const targetTouch = job.touchPurity || (job.targetPurity ? parsePurityValue(job.targetPurity, job.itemName) : ((job.itemName || "").toLowerCase().includes("fine") ? 99.5 : 91.6));

    // CRITICAL: initialIssuedFine must be the fine gold content (e.g. 100g × 99.5% = 99.5g fine or × 91.6% = 91.6g fine).
    // Using raw gross weight (100g) as fine weight caused Karigar 1's balance to be off by 0.5g / 0.1g.
    const initialIssuedFine = Number(job.fineGoldIssued) > 0
      ? Number(job.fineGoldIssued)
      : (initialIssuedGross > 0 ? parseFloat(((initialIssuedGross * targetTouch) / 100).toFixed(3)) : 0);

    // Stage 1 Output (from Karigar 1)
    const stg1Added = Number(job.stage1MetalAdded) || 0;
    const stg1Net = stg1Added !== 0 ? initialIssuedGross + stg1Added : (job.grossWeight || initialIssuedGross);
    const stg1Touch = job.stage1Touch || targetTouch;
    const stg1OutputFine = stg1Net > 0 ? parseFloat(((stg1Net * stg1Touch) / 100).toFixed(3)) : initialIssuedFine;

    // Stage 2 Output (from Karigar 2)
    const stg2Added = Number(job.stage2MetalAdded) || 0;
    const stg2Net = stg2Added !== 0 ? stg1Net + stg2Added : stg1Net;
    const stg2Touch = job.stage2Touch || targetTouch;
    const stg2OutputFine = stg2Net > 0 ? parseFloat(((stg2Net * stg2Touch) / 100).toFixed(3)) : stg1OutputFine;

    // Stage 3 Output (from Karigar 3 - Vault restock or return)
    const stg3Net = job.netWeight || (job.stage3MetalAdded !== undefined ? stg2Net + Number(job.stage3MetalAdded) : stg2Net);
    const stg3Touch = job.stage3Touch || targetTouch;
    const stg3OutputFine = (stg3Net > 0 && stg3Touch > 0) ? parseFloat(((stg3Net * stg3Touch) / 100).toFixed(3)) : (job.fineGoldReturned || stg2OutputFine);

    const jobDate = job.issueDate || ((job as any).createdAt ? new Date((job as any).createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]);
    const returnDate = job.returnDate || jobDate;

    // 1. KARIGAR 1 (Casting)
    if (isKarigar1) {
      if (initialIssuedFine > 0) {
        totalIssuedGross += initialIssuedGross;
        totalIssuedNet += initialIssuedGross;
        totalIssuedFine += initialIssuedFine;

        const effectiveTouch = initialIssuedGross > 0
          ? parseFloat(((initialIssuedFine / initialIssuedGross) * 100).toFixed(2))
          : targetTouch;

        registerRows.push({
          date: jobDate,
          type: "I",
          refNo: job.jobNo,
          party: job.karigarName,
          itemName: job.itemName,
          stamp: job.targetPurity || "24K",
          tagNo: job.sourceLotId || "",
          remarks: job.karigar1Instruction || `Jobwork Initial Pure Gold Issue #${job.jobNo}`,
          pc: job.pieces || 1,
          grWt: initialIssuedGross,
          less: 0,
          wt: initialIssuedGross,
          diaWt: 0,
          tunch: effectiveTouch,
          wstg: 0,
          lbr: 0,
          fine: initialIssuedFine,
          total: 0,
        });
      }

      const hasNextStage = !!(job.karigar2Id || job.karigar2Name || job.karigar3Id || job.karigar3Name || job.status === "Completed & Restocked");
      if (stg1OutputFine > 0 && hasNextStage) {
        totalReceivedGross += stg1Net;
        totalReceivedNet += stg1Net;
        totalReceivedFine += stg1OutputFine;

        registerRows.push({
          date: returnDate,
          type: "R",
          refNo: job.jobNo,
          party: job.karigarName,
          itemName: job.itemName,
          stamp: `${stg1Touch}%`,
          tagNo: job.savedLotId || "",
          remarks: `Stage 1 Handover (${stg1Net}g @ ${stg1Touch}%) to ${job.karigar2Name || 'Next Karigar'}`,
          pc: -(job.pieces || 1),
          grWt: -stg1Net,
          less: 0,
          wt: -stg1Net,
          diaWt: 0,
          tunch: stg1Touch,
          wstg: 0,
          lbr: job.stage1Labour || 0,
          fine: -stg1OutputFine,
          total: 0,
        });
      }
    }

    // 2. KARIGAR 2 (Setting)
    if (isKarigar2) {
      if (stg1OutputFine > 0) {
        totalIssuedGross += stg1Net;
        totalIssuedNet += stg1Net;
        totalIssuedFine += stg1OutputFine;

        registerRows.push({
          date: jobDate,
          type: "I",
          refNo: job.jobNo,
          party: job.karigar2Name,
          itemName: job.itemName,
          stamp: `${stg1Touch}%`,
          tagNo: "",
          remarks: `Stage 2 Received (${stg1Net}g @ ${stg1Touch}%) from ${job.karigarName || 'Karigar 1'}`,
          pc: job.pieces || 1,
          grWt: stg1Net,
          less: 0,
          wt: stg1Net,
          diaWt: 0,
          tunch: stg1Touch,
          wstg: 0,
          lbr: 0,
          fine: stg1OutputFine,
          total: 0,
        });
      }

      const hasNextStage = !!(job.karigar3Id || job.karigar3Name || job.status === "Completed & Restocked");
      if (stg2OutputFine > 0 && hasNextStage) {
        totalReceivedGross += stg2Net;
        totalReceivedNet += stg2Net;
        totalReceivedFine += stg2OutputFine;

        registerRows.push({
          date: returnDate,
          type: "R",
          refNo: job.jobNo,
          party: job.karigar2Name,
          itemName: job.itemName,
          stamp: `${stg2Touch}%`,
          tagNo: job.savedLotId || "",
          remarks: `Stage 2 Handover (${stg2Net}g @ ${stg2Touch}%) to ${job.karigar3Name || 'Next Karigar'}`,
          pc: -(job.pieces || 1),
          grWt: -stg2Net,
          less: 0,
          wt: -stg2Net,
          diaWt: 0,
          tunch: stg2Touch,
          wstg: 0,
          lbr: job.stage2Labour || 0,
          fine: -stg2OutputFine,
          total: 0,
        });
      }
    }

    // 3. KARIGAR 3 (Polishing & Restock)
    if (isKarigar3) {
      const hasKarigar2 = !!(job.karigar2Id || job.karigar2Name);
      const hasKarigar1 = !!(job.karigarId || job.karigarName);
      const incomingFine = hasKarigar2 ? stg2OutputFine : (hasKarigar1 ? stg1OutputFine : initialIssuedFine);
      const incomingNet = hasKarigar2 ? stg2Net : (hasKarigar1 ? stg1Net : initialIssuedFine);
      const incomingTouch = hasKarigar2 ? stg2Touch : (hasKarigar1 ? stg1Touch : 100);

      if (incomingFine > 0) {
        totalIssuedGross += incomingNet;
        totalIssuedNet += incomingNet;
        totalIssuedFine += incomingFine;

        registerRows.push({
          date: jobDate,
          type: "I",
          refNo: job.jobNo,
          party: job.karigar3Name,
          itemName: job.itemName,
          stamp: `${incomingTouch}%`,
          tagNo: "",
          remarks: `Stage 3 Received (${incomingNet}g @ ${incomingTouch}%) from ${job.karigar2Name || job.karigarName || 'Karigar 2'}`,
          pc: job.pieces || 1,
          grWt: incomingNet,
          less: 0,
          wt: incomingNet,
          diaWt: 0,
          tunch: incomingTouch,
          wstg: 0,
          lbr: 0,
          fine: incomingFine,
          total: 0,
        });
      }

      if (stg3OutputFine > 0) {
        totalReceivedGross += stg3Net;
        totalReceivedNet += stg3Net;
        totalReceivedFine += stg3OutputFine;

        registerRows.push({
          date: returnDate,
          type: "R",
          refNo: job.jobNo,
          party: job.karigar3Name,
          itemName: job.itemName,
          stamp: `${stg3Touch}%`,
          tagNo: job.savedLotId || "",
          remarks: job.status === "Completed & Restocked" ? "Finished item restocked to inventory vault" : `Stage 3 Return (${stg3Net}g @ ${stg3Touch}%)`,
          pc: -(job.pieces || 1),
          grWt: -stg3Net,
          less: 0,
          wt: -stg3Net,
          diaWt: 0,
          tunch: stg3Touch,
          wstg: job.wastage || 0,
          lbr: job.stage3Labour || job.labourPercentage || 0,
          fine: -stg3OutputFine,
          total: 0,
        });
      }
    }
  });

  const openingFine = karigar.openingFineGold || 0;
  const netCalculatedFineBalance = openingFine + (totalIssuedFine - totalReceivedFine);

  return {
    totalIssuedGross,
    totalReceivedGross,
    totalIssuedNet,
    totalReceivedNet,
    totalIssuedDiaWt,
    totalReceivedDiaWt,
    totalIssuedDiaPcs,
    totalReceivedDiaPcs,
    totalIssuedFine,
    totalReceivedFine,
    netCalculatedFineBalance,
    registerRows,
  };
};

export const getKarigars = async (req: Request, res: Response): Promise<void> => {
  try {
    const karigars = await Karigar.find().sort({ createdAt: -1 }).lean();
    const KarigarVoucher = (await import("../models/KarigarVoucher")).default;
    const allVouchers = await KarigarVoucher.find().lean();
    const allJobworks = await Jobwork.find().lean();

    const karigarsWithLiveBal = karigars.map((k) => {
      const liveBal = computeKarigarLiveBalance(k, allVouchers, allJobworks);
      return {
        ...k,
        goldIssued: liveBal.totalIssuedFine,
        goldReturned: liveBal.totalReceivedFine,
        totalIssuedFine: liveBal.totalIssuedFine,
        totalReceivedFine: liveBal.totalReceivedFine,
        totalIssuedGross: liveBal.totalIssuedGross,
        totalReceivedGross: liveBal.totalReceivedGross,
        fineGoldBalance: liveBal.netCalculatedFineBalance,
      };
    });

    res.json(karigarsWithLiveBal);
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
    let karigar = await Karigar.findById(id);
    if (!karigar) {
      karigar = await Karigar.findOne({ code: id });
    }

    if (karigar) {
      const kId = karigar._id.toString();
      const kName = karigar.name;
      const kCode = karigar.code;

      await Karigar.findByIdAndDelete(karigar._id);

      const KarigarVoucher = (await import("../models/KarigarVoucher")).default;
      await KarigarVoucher.deleteMany({
        $or: [{ karigarId: kId }, { karigarId: kCode }, { karigarName: kName }],
      });

      await LedgerEntry.deleteMany({
        $or: [{ party: kName }, { account: kName }, { partyId: kId }],
      });

      await UniversalLedgerEntry.deleteMany({
        $or: [{ partyId: kId }, { partyName: kName }],
      });

      await KarigarMetalLedger.deleteMany({
        $or: [{ karigarId: kId }, { karigarName: kName }],
      });

      await Jobwork.deleteMany({
        $or: [
          { karigarId: kId },
          { karigarId: kCode },
          { karigarName: kName },
          { karigar2Id: kId },
          { karigar3Id: kId },
        ],
      });

    } else {
      await Karigar.findByIdAndDelete(id);
    }

    res.json({ message: "Karigar and associated ledger/vouchers deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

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

    const vouchers = await KarigarVoucher.find({
      $or: [{ karigarId: kId }, { karigarId: kCode }, { karigarName: kName }],
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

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

    const ledgerEntries = await LedgerEntry.find({
      $or: [{ party: kName }, { account: kName }],
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const liveBal = computeKarigarLiveBalance(karigar, vouchers, jobworks);

    const summary = {
      grWtGold: liveBal.totalIssuedGross - liveBal.totalReceivedGross,
      ntWtGold: liveBal.totalIssuedNet - liveBal.totalReceivedNet,
      diaWeight: (karigar.diamondBalance !== undefined && karigar.diamondBalance !== 0) ? karigar.diamondBalance : (liveBal.totalIssuedDiaWt - liveBal.totalReceivedDiaWt),
      diaPc: (karigar.diamondPcs !== undefined && karigar.diamondPcs !== 0) ? karigar.diamondPcs : (liveBal.totalIssuedDiaPcs - liveBal.totalReceivedDiaPcs),
      goldFineBalance: liveBal.netCalculatedFineBalance,
      totalIssuedFine: liveBal.totalIssuedFine,
      totalReceivedFine: liveBal.totalReceivedFine,
      metalAdded: liveBal.netCalculatedFineBalance < 0 ? Math.abs(liveBal.netCalculatedFineBalance) : 0,
      metalLeft: liveBal.netCalculatedFineBalance > 0 ? liveBal.netCalculatedFineBalance : 0,
      cashBalance: karigar.cashBalance || 0,
    };

    res.json({
      karigar: {
        ...karigar,
        fineGoldBalance: liveBal.netCalculatedFineBalance,
      },
      vouchers,
      jobworks,
      ledgerEntries,
      registerRows: liveBal.registerRows,
      summary,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// GET /api/karigars/:id/statement (Passbook-style Gold Khata & Job Material Ledger)
export const getKarigarStatement = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    let karigar = await Karigar.findById(id).lean();
    if (!karigar) {
      karigar = await Karigar.findOne({ $or: [{ code: id }, { name: id }] }).lean();
    }
    if (!karigar) {
      res.status(404).json({ error: "Karigar profile not found" });
      return;
    }

    const kId = karigar._id.toString();
    const ledger = await KarigarMetalLedger.find({ karigarId: kId })
      .sort({ createdAt: -1 })
      .lean();

    const khataBal = karigar.fineGoldKhata || 0;
    const jobMatBal = karigar.jobMaterialBalance || 0;

    let khataStatus = "BALANCED";
    if (khataBal > 0) {
      khataStatus = "SHOP_OWES_KARIGAR"; // Credit: Shop owes Karigar gold
    } else if (khataBal < 0) {
      khataStatus = "KARIGAR_OWES_SHOP"; // Debit: Karigar owes Shop gold
    }

    res.json({
      karigar,
      fineGoldKhata: khataBal,
      jobMaterialBalance: jobMatBal,
      khataStatus,
      ledger,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/karigars/:id/settle-khata (Settle Gold Khata Credit/Debit)
export const settleKarigarKhata = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    const {
      metalType = "Gold",
      settlementAmount,
      settlementType, // "PAY_KARIGAR" | "RECEIVE_FROM_KARIGAR"
      paymentMode = "PHYSICAL_GOLD", // "PHYSICAL_GOLD" | "CASH_EQUIVALENT"
      narration = "",
    } = req.body;

    const goldRatePerGram = Number(req.body.goldRatePerGram) > 0 ? Number(req.body.goldRatePerGram) : 0;

    const amt = Number(settlementAmount);
    if (!amt || amt <= 0 || !settlementType) {
      res.status(400).json({ error: "settlementAmount (grams) and settlementType are required" });
      return;
    }

    const karigar = await Karigar.findById(id);
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const prevKhata = karigar.fineGoldKhata || 0;
    const prevJobMat = karigar.jobMaterialBalance || 0;

    // PAY_KARIGAR: Shop gives gold to Karigar -> reduces Karigar's Credit balance (Khata -amt)
    // RECEIVE_FROM_KARIGAR: Karigar gives gold to Shop -> reduces Karigar's Debit balance (Khata +amt)
    const khataDelta = settlementType === "PAY_KARIGAR" ? -amt : amt;
    const newKhata = parseFloat((prevKhata + khataDelta).toFixed(3));

    karigar.fineGoldKhata = newKhata;
    karigar.fineGoldBalance = newKhata;
    await karigar.save();

    // Record in KarigarMetalLedger
    const vNo = `STL-${Date.now().toString().slice(-6)}`;
    const direction = settlementType === "PAY_KARIGAR" ? "DEBIT" : "CREDIT";

    const ledgerDoc = await KarigarMetalLedger.create({
      tenantId: karigar.tenantId || "default-tenant",
      karigarId: String(karigar._id),
      karigarName: karigar.name,
      voucherNo: vNo,
      transactionType: "METAL_SETTLEMENT",
      direction,
      metalType: metalType as any,
      grossWeight: amt,
      fineWeight: amt,
      tunch: 99.9,
      quantity: khataDelta,
      previousKhataBalance: prevKhata,
      khataBalanceAfter: newKhata,
      previousJobMaterialBalance: prevJobMat,
      jobMaterialBalanceAfter: prevJobMat,
      description: narration || `Khata Settlement: ${settlementType} ${amt}g fine gold via ${paymentMode}`,
      createdBy: "System Admin",
    });

    // If payment mode is physical gold, update vault inventory stock lot accordingly!
    if (paymentMode === "PHYSICAL_GOLD") {
      const vaultLots = await InventoryLot.find({ status: "In Vault" }).sort({ createdAt: -1 });
      if (vaultLots.length > 0) {
        const targetLot = vaultLots[0];
        const mType = settlementType === "PAY_KARIGAR" ? "KARIGAR_ISSUE" : "KARIGAR_RESTOCK";
        await InventoryService.recordMovement({
          tenantId: targetLot.tenantId || "default-tenant",
          productId: String(targetLot._id),
          movementType: mType as any,
          referenceType: "SETTLEMENT",
          referenceId: vNo,
          quantity: 0,
          grossWeight: amt,
          netWeight: amt,
          rate: Number(goldRatePerGram),
          totalValue: amt * Number(goldRatePerGram),
          locationId: targetLot.locationId || "MAIN_VAULT",
          locationName: targetLot.warehouse || "HQ Vault",
          remarks: `Physical gold settlement ${settlementType} (${amt}g) for Karigar ${karigar.name}`,
          allowNegativeStock: true,
        });
      }
    }

    res.json({
      message: `Khata settled successfully for Karigar ${karigar.name}`,
      karigar,
      settlementLedger: ledgerDoc,
    });
  } catch (error) {
    console.error("[settleKarigarKhata Error]", error);
    res.status(400).json({ error: (error as Error).message });
  }
};


