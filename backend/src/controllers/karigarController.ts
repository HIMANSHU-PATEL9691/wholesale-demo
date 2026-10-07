import { Request, Response } from "express";
import { parsePurityValue } from "../utils/purityUtils";

import Karigar from "../models/Karigar";
import LedgerEntry from "../models/LedgerEntry";
import Jobwork from "../models/Jobwork";
import KarigarMetalLedger from "../models/KarigarMetalLedger";
import InventoryLot from "../models/InventoryLot";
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
    const isIssue = vch.voucherType === "ISSUE" || vch.type === "ISSUE";
    const sign = isIssue ? 1 : -1;

    if (!vch.items || vch.items.length === 0) {
      const vFine = Number(vch.totalFineGold || vch.pureWeightGrams || vch.netWeight || 0);
      const vGross = Number(vch.totalGrossWeight || vch.grossWeight || vch.netWeight || 0);
      const vNet = Number(vch.totalNetWeight || vch.netWeight || 0);
      if (isIssue) {
        totalIssuedGross += vGross;
        totalIssuedNet += vNet;
        totalIssuedFine += vFine;
      } else {
        totalReceivedGross += vGross;
        totalReceivedNet += vNet;
        totalReceivedFine += vFine;
      }
      registerRows.push({
        voucherId: vch._id || vch.id,
        isVoucher: true,
        date: vch.date,
        type: isIssue ? "I" : "R",
        refNo: vch.billNo,
        party: vch.karigarName,
        itemName: "Gold Metal",
        stamp: "24K",
        tagNo: "",
        remarks: vch.narration || "",
        pc: 0,
        grWt: vGross * sign,
        less: 0,
        wt: vNet * sign,
        diaWt: 0,
        tunch: 100,
        wstg: 0,
        lbr: 0,
        fine: vFine * sign,
        total: vch.totalAmount || 0,
      });
    } else {
      (vch.items || []).forEach((item: any) => {
        const itemFine = Number(item.fineGold) || (Number(item.netWeight || 0) * (Number(item.tunch || 91.6) / 100));
        const itemGross = Number(item.grossWeight || item.netWeight || 0);
        const itemNet = Number(item.netWeight || 0);
        const diaWt = (item.diamondWeight || 0) * sign;
        const pcs = (item.pieces || 0) * sign;
        const gr = itemGross * sign;
        const wt = itemNet * sign;
        const fine = itemFine * sign;

        if (isIssue) {
          totalIssuedGross += itemGross;
          totalIssuedNet += itemNet;
          totalIssuedDiaWt += item.diamondWeight || 0;
          totalIssuedDiaPcs += item.pieces || 0;
          totalIssuedFine += itemFine;
        } else {
          totalReceivedGross += itemGross;
          totalReceivedNet += itemNet;
          totalReceivedDiaWt += item.diamondWeight || 0;
          totalReceivedDiaPcs += item.pieces || 0;
          totalReceivedFine += itemFine;
        }

        registerRows.push({
          voucherId: vch._id || vch.id,
          isVoucher: true,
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
    }
  });

  // 2. Also process Jobworks for complete live balance
  const myJobworks = (jobworks || []).filter((j: any) =>
    String(j.karigarId) === kId || String(j.karigarCode) === kCode || (j.karigarName || "").toLowerCase().trim() === (kName || "").toLowerCase().trim()
  );
  myJobworks.forEach((j: any) => {
    const jFine = Number(j.fineGoldIssued || j.pureGoldIssued || 0);
    const jRecvFine = Number(j.pureGoldReceived || j.fineGoldReceived || 0);
    if (jFine > 0) totalIssuedFine += jFine;
    if (jRecvFine > 0) totalReceivedFine += jRecvFine;
    if (Number(j.grossWeight || 0) > 0) totalIssuedGross += Number(j.grossWeight || 0);
  });

  const openingFine = Number(karigar.openingFineGold || 0);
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

    // Auto-generate or validate unique sequential Karigar code
    const isSub = !!req.body.isSubSupplier;
    const prefix = isSub ? "SUB-" : "KRG-";

    if (!req.body.code || String(req.body.code).trim() === "") {
      const allKarigars = await Karigar.find().select("code").lean();
      let maxNum = 100;
      allKarigars.forEach((k: any) => {
        if (k.code) {
          const match = String(k.code).match(/(\d+)/);
          if (match && match[1]) {
            const num = parseInt(match[1], 10);
            if (num > maxNum) maxNum = num;
          }
        }
      });
      req.body.code = `${prefix}${maxNum + 1}`;
    } else {
      req.body.code = String(req.body.code).trim().toUpperCase();
      const existing = await Karigar.findOne({ code: req.body.code }).lean();
      if (existing) {
        const allKarigars = await Karigar.find().select("code").lean();
        let maxNum = 100;
        allKarigars.forEach((k: any) => {
          if (k.code) {
            const match = String(k.code).match(/(\d+)/);
            if (match && match[1]) {
              const num = parseInt(match[1], 10);
              if (num > maxNum) maxNum = num;
            }
          }
        });
        req.body.code = `${prefix}${maxNum + 1}`;
      }
    }

    if (!req.body.username || req.body.username === "N/A") {
      const cleanName = (req.body.name || "karigar").toLowerCase().replace(/[^a-z0-9]/g, "");
      req.body.username = `${cleanName}_${req.body.code.toLowerCase()}`;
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

export const clearKarigarProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    let karigar = await Karigar.findById(id);
    if (!karigar) {
      karigar = await Karigar.findOne({ code: id });
    }
    if (!karigar) {
      karigar = await Karigar.findOne({ username: id });
    }

    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const kId = karigar._id.toString();
    const kName = karigar.name;
    const kCode = karigar.code;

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

    // Reset balances and totals on the Karigar document while preserving ID, code, name, phone, etc.
    karigar.goldIssued = 0;
    karigar.goldReturned = 0;
    karigar.jobCount = 0;
    karigar.jobMaterialBalance = 0;
    karigar.fineGoldKhata = 0;
    karigar.silverFineKhata = 0;
    karigar.diamondKhataCarats = 0;
    karigar.diamondKhataPcs = 0;
    karigar.cashKhataBalance = 0;
    karigar.fineGoldBalance = 0;
    karigar.silverFineBalance = 0;
    karigar.diamondBalance = 0;
    karigar.diamondPcs = 0;
    karigar.cashBalance = 0;
    karigar.openingFineGold = 0;
    karigar.openingCash = 0;

    const saved = await karigar.save();

    res.json({
      message: `Profile transactions and balances for Karigar "${karigar.name}" (${karigar.code}) cleared successfully without deleting the ID.`,
      karigar: saved,
    });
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

    const pendingVouchers = (vouchers || []).filter(
      (v: any) => v.isPendingStage === true && v.stageStatus === "STAGE1_SAVED"
    );
    const pendingStageItems: any[] = [];
    pendingVouchers.forEach((v: any) => {
      (v.items || []).forEach((item: any, idx: number) => {
        pendingStageItems.push({
          id: `${v._id}-${idx}`,
          voucherId: v._id,
          billNo: v.billNo,
          itemName: item.itemName,
          stamp: item.stamp || "22K",
          wt: item.netWeight || item.grossWeight,
          grWt: item.grossWeight,
          baseGoldWeight: item.netWeight || item.grossWeight,
          tunch: item.tunch,
          wstg: item.wastage,
          labWastage: item.wastage,
          fine: item.fineGold,
          pc: item.pieces || 1,
          pieces: item.pieces || 1,
          remarks: item.remarks,
        });
      });
    });

    res.json({
      karigar: {
        ...karigar,
        fineGoldBalance: liveBal.netCalculatedFineBalance,
      },
      vouchers,
      jobworks,
      ledgerEntries,
      registerRows: liveBal.registerRows,
      pendingStageItems,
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


