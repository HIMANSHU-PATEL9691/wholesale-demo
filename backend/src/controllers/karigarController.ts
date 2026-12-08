import bcrypt from "bcryptjs";
import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { InventoryService } from "../services/InventoryService";
import { SequenceService } from "../services/SequenceService";
import { LedgerService } from "../services/LedgerService";
import {
  isUuid,
  toDec,
  decNum,
  roundCash,
  roundMetal,
  roundPurity,
  addDec,
  subDec,
  mulDec,
  divDec,
} from "../utils/decimal";
import {
  serializeKarigar,
  serializeKarigarVoucher,
  serializeKarigarMetalLedger,
  serializeJobwork,
  serializeLedgerEntry,
} from "../utils/serializer";

function canAccessKarigar(req: Request, karigarId: string): boolean {
  if (!req.user) return false;
  if (req.user.role === "KARIGAR") {
    return req.user.karigarId === karigarId;
  }
  return true;
}

export const computeKarigarLiveBalance = (karigar: any, vouchers: any[], jobworks: any[]) => {
  const kId = String(karigar.id || karigar._id);
  const kName = String(karigar.name || "");
  const kCode = String(karigar.code || "");

  let totalIssuedFine = toDec(0);
  let totalReceivedFine = toDec(0);
  let totalIssuedGross = toDec(0);
  let totalReceivedGross = toDec(0);
  let totalIssuedNet = toDec(0);
  let totalReceivedNet = toDec(0);
  let totalIssuedDiaWt = toDec(0);
  let totalReceivedDiaWt = toDec(0);
  let totalIssuedDiaPcs = 0;
  let totalReceivedDiaPcs = 0;

  const registerRows: any[] = [];

  const myVouchers = (vouchers || []).filter(
    (vch) =>
      !vch.isCancelled &&
      (vch.karigarId === kId || vch.karigarId === kCode || vch.karigarName === kName)
  );

  myVouchers.forEach((vch) => {
    const isIssue = vch.voucherType === "ISSUE" || vch.type === "ISSUE";
    const sign = isIssue ? 1 : -1;

    if (!vch.items || vch.items.length === 0) {
      const vFine = toDec(vch.totalFineGold || vch.pureWeightGrams || vch.netWeight || 0);
      const vGross = toDec(vch.totalGrossWeight || vch.grossWeight || vch.netWeight || 0);
      const vNet = toDec(vch.totalNetWeight || vch.netWeight || 0);

      if (isIssue) {
        totalIssuedGross = addDec(totalIssuedGross, vGross);
        totalIssuedNet = addDec(totalIssuedNet, vNet);
        totalIssuedFine = addDec(totalIssuedFine, vFine);
      } else {
        totalReceivedGross = addDec(totalReceivedGross, vGross);
        totalReceivedNet = addDec(totalReceivedNet, vNet);
        totalReceivedFine = addDec(totalReceivedFine, vFine);
      }

      registerRows.push({
        voucherId: vch.id || vch._id,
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
        grWt: decNum(vGross) * sign,
        less: 0,
        wt: decNum(vNet) * sign,
        diaWt: 0,
        tunch: 100,
        wstg: 0,
        lbr: 0,
        fine: decNum(vFine) * sign,
        total: decNum(vch.totalAmount || 0),
      });
    } else {
      (vch.items || []).forEach((item: any) => {
        const itemNet = toDec(item.netWeight || 0);
        const itemFine = toDec(item.fineGold).gt(0)
          ? toDec(item.fineGold)
          : divDec(mulDec(itemNet, toDec(item.tunch || 91.6)), 100);
        const itemGross = toDec(item.grossWeight || item.netWeight || 0);
        const diaWtNum = decNum(item.diamondWeight || 0) * sign;
        const pcs = (Number(item.pieces) || 0) * sign;

        if (isIssue) {
          totalIssuedGross = addDec(totalIssuedGross, itemGross);
          totalIssuedNet = addDec(totalIssuedNet, itemNet);
          totalIssuedDiaWt = addDec(totalIssuedDiaWt, item.diamondWeight || 0);
          totalIssuedDiaPcs += Number(item.pieces) || 0;
          totalIssuedFine = addDec(totalIssuedFine, itemFine);
        } else {
          totalReceivedGross = addDec(totalReceivedGross, itemGross);
          totalReceivedNet = addDec(totalReceivedNet, itemNet);
          totalReceivedDiaWt = addDec(totalReceivedDiaWt, item.diamondWeight || 0);
          totalReceivedDiaPcs += Number(item.pieces) || 0;
          totalReceivedFine = addDec(totalReceivedFine, itemFine);
        }

        registerRows.push({
          voucherId: vch.id || vch._id,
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
          grWt: decNum(itemGross) * sign,
          less: decNum(item.lessWeight || 0) * sign,
          wt: decNum(itemNet) * sign,
          diaWt: diaWtNum,
          tunch: decNum(item.tunch),
          wstg: decNum(item.wastage),
          lbr: decNum(item.labour),
          fine: decNum(itemFine) * sign,
          total: decNum(item.total || 0),
        });
      });
    }
  });

  const myJobworks = (jobworks || []).filter(
    (j: any) =>
      !j.isCancelled &&
      (String(j.karigarId) === kId ||
        String(j.karigarCode) === kCode ||
        (j.karigarName || "").toLowerCase().trim() === kName.toLowerCase().trim())
  );

  myJobworks.forEach((j: any) => {
    const jFine = toDec(j.fineGoldIssued || j.pureGoldIssued || 0);
    const jRecvFine = toDec(j.pureGoldReceived || j.fineGoldReturned || 0);
    if (jFine.gt(0)) totalIssuedFine = addDec(totalIssuedFine, jFine);
    if (jRecvFine.gt(0)) totalReceivedFine = addDec(totalReceivedFine, jRecvFine);
    if (toDec(j.grossWeight).gt(0)) totalIssuedGross = addDec(totalIssuedGross, j.grossWeight);
  });

  const openingFine = toDec(karigar.openingFineGold || 0);
  const netCalculatedFineBalance = roundMetal(addDec(openingFine, subDec(totalIssuedFine, totalReceivedFine)));

  return {
    totalIssuedGross: decNum(roundMetal(totalIssuedGross)),
    totalReceivedGross: decNum(roundMetal(totalReceivedGross)),
    totalIssuedNet: decNum(roundMetal(totalIssuedNet)),
    totalReceivedNet: decNum(roundMetal(totalReceivedNet)),
    totalIssuedDiaWt: decNum(roundMetal(totalIssuedDiaWt)),
    totalReceivedDiaWt: decNum(roundMetal(totalReceivedDiaWt)),
    totalIssuedDiaPcs,
    totalReceivedDiaPcs,
    totalIssuedFine: decNum(roundMetal(totalIssuedFine)),
    totalReceivedFine: decNum(roundMetal(totalReceivedFine)),
    netCalculatedFineBalance: decNum(netCalculatedFineBalance),
    registerRows,
  };
};

export const getKarigars = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));

    const where: Prisma.KarigarWhereInput = { tenantId, isActive: true };
    if (req.user?.role === "KARIGAR") {
      if (!req.user.karigarId) {
        res.json([]);
        return;
      }
      where.id = req.user.karigarId;
    }

    const [karigars, allVouchers, allJobworks] = await Promise.all([
      prisma.karigar.findMany({ where, orderBy: { createdAt: "desc" } }),
      prisma.karigarVoucher.findMany({
        where: { tenantId, isCancelled: false },
        include: { items: true },
      }),
      prisma.jobwork.findMany({ where: { tenantId, isCancelled: false } }),
    ]);

    const serialized = karigars.map((k) => {
      const liveBal = computeKarigarLiveBalance(k, allVouchers, allJobworks);
      const base = serializeKarigar(k)!;
      return {
        ...base,
        goldIssued: liveBal.totalIssuedFine,
        goldReturned: liveBal.totalReceivedFine,
        totalIssuedFine: liveBal.totalIssuedFine,
        totalReceivedFine: liveBal.totalReceivedFine,
        totalIssuedGross: liveBal.totalIssuedGross,
        totalReceivedGross: liveBal.totalReceivedGross,
        fineGoldBalance: liveBal.netCalculatedFineBalance,
      };
    });

    res.json(serialized);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const b = req.body;
    const cleanName = String(b.name || "").trim();
    if (!cleanName) {
      res.status(400).json({ error: "Karigar name is required" });
      return;
    }

    const saved = await prisma.$transaction(async (tx) => {
      const isSub = Boolean(b.isSubSupplier);
      const prefix = isSub ? "SUB" : "KRG";

      let code = String(b.code || "").trim().toUpperCase();
      if (!code) {
        await SequenceService.bumpSequenceFloor(tenantId, `${prefix}_CODE`, "", 100, tx);
        const seq = await SequenceService.nextSequence(tenantId, `${prefix}_CODE`, "", tx);
        code = `${prefix}-${seq}`;
      } else {
        const dup = await tx.karigar.findUnique({ where: { tenantId_code: { tenantId, code } } });
        if (dup) {
          await SequenceService.bumpSequenceFloor(tenantId, `${prefix}_CODE`, "", 100, tx);
          const seq = await SequenceService.nextSequence(tenantId, `${prefix}_CODE`, "", tx);
          code = `${prefix}-${seq}`;
        }
      }

      let username = String(b.username || "").trim();
      if (!username || username === "N/A") {
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "karigar";
        username = `${slug}_${code.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      }

      let parentSupplierId: string | null = null;
      if (b.parentSupplierId && isUuid(b.parentSupplierId)) {
        parentSupplierId = b.parentSupplierId;
      }

      const opFineGold = roundMetal(b.openingFineGold ?? b.fineGoldBalance ?? b.fineGoldKhata ?? 0);
      const opCash = roundCash(b.openingCash ?? b.cashBalance ?? b.cashKhataBalance ?? 0);

      const created = await tx.karigar.create({
        data: {
          tenantId,
          code,
          name: cleanName,
          username,
          phone: String(b.phone || ""),
          specialization: String(b.specialization || "General Ornaments"),
          status: String(b.status || "Active"),
          goldIssued: roundMetal(b.goldIssued || 0),
          goldReturned: roundMetal(b.goldReturned || 0),
          jobCount: Number(b.jobCount || 0),
          jobMaterialBalance: roundMetal(b.jobMaterialBalance || 0),
          fineGoldKhata: roundMetal(b.fineGoldKhata ?? opFineGold),
          silverFineKhata: roundMetal(b.silverFineKhata ?? 0),
          diamondKhataCarats: roundMetal(b.diamondKhataCarats ?? b.diamondBalance ?? 0),
          diamondKhataPcs: Number(b.diamondKhataPcs ?? b.diamondPcs ?? 0),
          cashKhataBalance: roundCash(b.cashKhataBalance ?? opCash),
          openingFineGold: opFineGold,
          openingCash: opCash,
          castingRatePerGm: roundCash(b.labourRates?.castingRatePerGm ?? b.castingRatePerGm ?? 2.0),
          settingRatePerPc: roundCash(b.labourRates?.settingRatePerPc ?? b.settingRatePerPc ?? 15.0),
          polishingRatePerGm: roundCash(b.labourRates?.polishingRatePerGm ?? b.polishingRatePerGm ?? 1.0),
          isSubSupplier: isSub,
          parentSupplierId,
          parentSupplierName: String(b.parentSupplierName || ""),
        },
      });

      // Optionally create secure bcrypt-hashed Karigar portal User login if password provided
      if (b.password && String(b.password).length >= 6) {
        const normalizedUsername = username.toLowerCase();
        const passwordHash = await bcrypt.hash(String(b.password), 10);
        const existingUser = await tx.user.findUnique({
          where: { tenantId_username: { tenantId, username: normalizedUsername } },
        });
        if (!existingUser) {
          await tx.user.create({
            data: {
              tenantId,
              username: normalizedUsername,
              passwordHash,
              name: cleanName,
              role: "KARIGAR",
              karigarId: created.id,
              isActive: true,
            },
          });
        }
      }

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "CREATE",
          module: "KARIGAR",
          recordId: created.id,
          recordTitle: `${created.name} (${created.code})`,
          newValue: serializeKarigar(created),
          notes: `Created Karigar ${created.name}`,
        },
        tx
      );

      return created;
    });

    res.status(201).json(serializeKarigar(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const b = req.body;

    const existing = isUuid(id)
      ? await prisma.karigar.findFirst({ where: { id, tenantId } })
      : await prisma.karigar.findFirst({
          where: { tenantId, OR: [{ code: id }, { username: id }] },
        });

    if (!existing) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.karigar.update({
        where: { id: existing.id },
        data: {
          name: b.name !== undefined ? String(b.name).trim() : existing.name,
          phone: b.phone !== undefined ? String(b.phone) : existing.phone,
          specialization: b.specialization !== undefined ? String(b.specialization) : existing.specialization,
          status: b.status !== undefined ? String(b.status) : existing.status,
          castingRatePerGm:
            b.labourRates?.castingRatePerGm !== undefined
              ? roundCash(b.labourRates.castingRatePerGm)
              : existing.castingRatePerGm,
          settingRatePerPc:
            b.labourRates?.settingRatePerPc !== undefined
              ? roundCash(b.labourRates.settingRatePerPc)
              : existing.settingRatePerPc,
          polishingRatePerGm:
            b.labourRates?.polishingRatePerGm !== undefined
              ? roundCash(b.labourRates.polishingRatePerGm)
              : existing.polishingRatePerGm,
          isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
        },
      });

      // Update linked User password safely if supplied (plaintext password is NEVER stored on Karigar)
      if (b.password && String(b.password).length >= 6) {
        const passwordHash = await bcrypt.hash(String(b.password), 10);
        const linkedUser = await tx.user.findUnique({ where: { karigarId: saved.id } });
        if (linkedUser) {
          await tx.user.update({ where: { id: linkedUser.id }, data: { passwordHash, name: saved.name } });
        } else if (saved.username) {
          await tx.user.create({
            data: {
              tenantId,
              username: saved.username.toLowerCase(),
              passwordHash,
              name: saved.name,
              role: "KARIGAR",
              karigarId: saved.id,
              isActive: true,
            },
          });
        }
      }

      return saved;
    });

    res.json(serializeKarigar(updated));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteKarigar = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const archiveMode = req.query.archive === "true";

    const karigar = isUuid(id)
      ? await prisma.karigar.findFirst({ where: { id, tenantId } })
      : await prisma.karigar.findFirst({ where: { tenantId, code: id } });

    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const [vchCount, jobCount, metalLedgerCount, ledgerCount] = await Promise.all([
      prisma.karigarVoucher.count({ where: { tenantId, karigarId: karigar.id } }),
      prisma.jobwork.count({ where: { tenantId, OR: [{ karigarId: karigar.id }, { currentKarigarId: karigar.id }] } }),
      prisma.karigarMetalLedger.count({ where: { tenantId, karigarId: karigar.id } }),
      prisma.ledgerEntry.count({ where: { tenantId, karigarId: karigar.id } }),
    ]);

    if (vchCount > 0 || jobCount > 0 || metalLedgerCount > 0 || ledgerCount > 0) {
      if (archiveMode) {
        const archived = await prisma.$transaction(async (tx) => {
          await tx.user.updateMany({ where: { karigarId: karigar.id }, data: { isActive: false } });
          return tx.karigar.update({
            where: { id: karigar.id },
            data: { isActive: false, status: "Archived" },
          });
        });
        res.json({
          message: "Karigar archived cleanly; all historical vouchers, jobworks, and metal khata entries preserved",
          deleted: serializeKarigar(archived),
          archived: true,
        });
        return;
      }

      res.status(409).json({
        error:
          "Cannot permanently delete a Karigar with vouchers, jobworks, or metal ledger history. Pass ?archive=true to deactivate cleanly.",
        vouchers: vchCount,
        jobworks: jobCount,
        metalLedgerEntries: metalLedgerCount,
      });
      return;
    }

    const deleted = await prisma.$transaction(async (tx) => {
      await tx.user.deleteMany({ where: { karigarId: karigar.id } });
      return tx.karigar.delete({ where: { id: karigar.id } });
    });

    res.json({ message: "Karigar deleted successfully", deleted: serializeKarigar(deleted) });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const clearKarigarProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const karigar = isUuid(id)
      ? await prisma.karigar.findFirst({ where: { id, tenantId } })
      : await prisma.karigar.findFirst({
          where: { tenantId, OR: [{ code: id }, { username: id }, { name: id }] },
        });

    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    const saved = await prisma.$transaction(async (tx) => {
      await tx.karigarMetalLedger.deleteMany({ where: { tenantId, karigarId: karigar.id } });
      await tx.karigarVoucherItem.deleteMany({ where: { voucher: { tenantId, karigarId: karigar.id } } });
      await tx.karigarVoucher.deleteMany({ where: { tenantId, karigarId: karigar.id } });
      await tx.ledgerEntry.deleteMany({
        where: {
          tenantId,
          OR: [{ karigarId: karigar.id }, { party: karigar.name }, { account: karigar.name }],
        },
      });
      await tx.universalLedgerEntry.deleteMany({
        where: { tenantId, OR: [{ partyId: karigar.id }, { partyName: karigar.name }] },
      });
      await tx.jobworkStone.deleteMany({ where: { jobwork: { tenantId, karigarId: karigar.id } } });
      await tx.jobworkStageChallan.deleteMany({ where: { jobwork: { tenantId, karigarId: karigar.id } } });
      await tx.jobworkStage.deleteMany({ where: { jobwork: { tenantId, karigarId: karigar.id } } });
      await tx.jobwork.deleteMany({ where: { tenantId, karigarId: karigar.id } });

      return tx.karigar.update({
        where: { id: karigar.id },
        data: {
          goldIssued: toDec(0),
          goldReturned: toDec(0),
          jobCount: 0,
          jobMaterialBalance: toDec(0),
          fineGoldKhata: toDec(0),
          silverFineKhata: toDec(0),
          diamondKhataCarats: toDec(0),
          diamondKhataPcs: 0,
          cashKhataBalance: toDec(0),
          openingFineGold: toDec(0),
          openingCash: toDec(0),
        },
      });
    });

    res.json({
      message: `Profile transactions and balances for Karigar "${karigar.name}" (${karigar.code}) cleared successfully without deleting the ID.`,
      karigar: serializeKarigar(saved),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getKarigarLedger = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    if (!isUuid(id)) {
      res.status(400).json({ error: "Invalid Karigar UUID" });
      return;
    }

    const karigar = await prisma.karigar.findFirst({ where: { id, tenantId } });
    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    if (!canAccessKarigar(req, karigar.id)) {
      res.status(403).json({ error: "Access denied. Karigars can only view their own ledger." });
      return;
    }

    const entries = await prisma.ledgerEntry.findMany({
      where: {
        tenantId,
        isCancelled: false,
        OR: [{ karigarId: karigar.id }, { party: karigar.name }, { account: karigar.name }],
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      karigar: serializeKarigar(karigar),
      entries: entries.map(serializeLedgerEntry),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getKarigarWipSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const whereK: Prisma.KarigarWhereInput = { tenantId, isActive: true };
    if (req.user?.role === "KARIGAR" && req.user.karigarId) {
      whereK.id = req.user.karigarId;
    }

    const [activeJobs, karigars] = await Promise.all([
      prisma.jobwork.findMany({ where: { tenantId, isCancelled: false, status: "Issued / In Production" } }),
      prisma.karigar.findMany({ where: whereK }),
    ]);

    const summaryMap: Record<
      string,
      { karigarName: string; isSubSupplier: boolean; jobCount: number; fineGoldIssued: number }
    > = {};

    karigars.forEach((k) => {
      summaryMap[k.id] = {
        karigarName: k.name,
        isSubSupplier: k.isSubSupplier || false,
        jobCount: 0,
        fineGoldIssued: 0,
      };
    });

    activeJobs.forEach((job) => {
      if (summaryMap[job.karigarId]) {
        summaryMap[job.karigarId].jobCount += 1;
        summaryMap[job.karigarId].fineGoldIssued = decNum(
          roundMetal(addDec(summaryMap[job.karigarId].fineGoldIssued, job.fineGoldIssued))
        );
      }
    });

    res.json(Object.values(summaryMap));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getKarigarProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const karigar = isUuid(id)
      ? await prisma.karigar.findFirst({ where: { id, tenantId } })
      : await prisma.karigar.findFirst({
          where: {
            tenantId,
            OR: [
              { code: { equals: id, mode: "insensitive" } },
              { username: { equals: id, mode: "insensitive" } },
              { name: { equals: id, mode: "insensitive" } },
            ],
          },
        });

    if (!karigar) {
      res.status(404).json({ error: "Karigar not found" });
      return;
    }

    if (!canAccessKarigar(req, karigar.id)) {
      res.status(403).json({ error: "Access denied. Karigars can only view their own profile." });
      return;
    }

    const [vouchers, jobworks, ledgerEntries] = await Promise.all([
      prisma.karigarVoucher.findMany({
        where: {
          tenantId,
          isCancelled: false,
          OR: [{ karigarId: karigar.id }, { karigarName: karigar.name }],
        },
        include: { items: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      prisma.jobwork.findMany({
        where: {
          tenantId,
          isCancelled: false,
          OR: [
            { karigarId: karigar.id },
            { currentKarigarId: karigar.id },
            { karigarName: karigar.name },
            { karigar2Id: karigar.id },
            { karigar2Name: karigar.name },
            { karigar3Id: karigar.id },
            { karigar3Name: karigar.name },
          ],
        },
        include: { stages: true, stageChallans: true, stoneDetails: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.ledgerEntry.findMany({
        where: {
          tenantId,
          isCancelled: false,
          OR: [{ karigarId: karigar.id }, { party: karigar.name }, { account: karigar.name }],
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const liveBal = computeKarigarLiveBalance(karigar, vouchers, jobworks);
    const diaBal = decNum(karigar.diamondKhataCarats);

    const summary = {
      grWtGold: decNum(roundMetal(subDec(liveBal.totalIssuedGross, liveBal.totalReceivedGross))),
      ntWtGold: decNum(roundMetal(subDec(liveBal.totalIssuedNet, liveBal.totalReceivedNet))),
      diaWeight: diaBal !== 0 ? diaBal : decNum(roundMetal(subDec(liveBal.totalIssuedDiaWt, liveBal.totalReceivedDiaWt))),
      diaPc:
        karigar.diamondKhataPcs !== 0
          ? karigar.diamondKhataPcs
          : liveBal.totalIssuedDiaPcs - liveBal.totalReceivedDiaPcs,
      goldFineBalance: liveBal.netCalculatedFineBalance,
      totalIssuedFine: liveBal.totalIssuedFine,
      totalReceivedFine: liveBal.totalReceivedFine,
      metalAdded: liveBal.netCalculatedFineBalance < 0 ? Math.abs(liveBal.netCalculatedFineBalance) : 0,
      metalLeft: liveBal.netCalculatedFineBalance > 0 ? liveBal.netCalculatedFineBalance : 0,
      cashBalance: decNum(karigar.cashKhataBalance),
    };

    const pendingVouchers = vouchers.filter((v) => v.isPendingStage === true && v.stageStatus === "STAGE1_SAVED");
    const pendingStageItems: any[] = [];
    pendingVouchers.forEach((v) => {
      (v.items || []).forEach((item, idx) => {
        const net = decNum(item.netWeight) || decNum(item.grossWeight);
        pendingStageItems.push({
          id: `${v.id}-${idx}`,
          voucherId: v.id,
          billNo: v.billNo,
          itemName: item.itemName,
          stamp: item.stamp || "22K",
          wt: net,
          grWt: decNum(item.grossWeight),
          baseGoldWeight: net,
          tunch: decNum(item.tunch),
          wstg: decNum(item.wastage),
          labWastage: decNum(item.wastage),
          fine: decNum(item.fineGold),
          pc: item.pieces || 1,
          pieces: item.pieces || 1,
          remarks: item.remarks,
        });
      });
    });

    res.json({
      karigar: {
        ...serializeKarigar(karigar),
        fineGoldBalance: liveBal.netCalculatedFineBalance,
      },
      vouchers: vouchers.map(serializeKarigarVoucher),
      jobworks: jobworks.map(serializeJobwork),
      ledgerEntries: ledgerEntries.map(serializeLedgerEntry),
      registerRows: liveBal.registerRows,
      pendingStageItems,
      summary,
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getKarigarStatement = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const karigar = isUuid(id)
      ? await prisma.karigar.findFirst({ where: { id, tenantId } })
      : await prisma.karigar.findFirst({
          where: { tenantId, OR: [{ code: id }, { name: { equals: id, mode: "insensitive" } }] },
        });

    if (!karigar) {
      res.status(404).json({ error: "Karigar profile not found" });
      return;
    }

    if (!canAccessKarigar(req, karigar.id)) {
      res.status(403).json({ error: "Access denied. Karigars can only view their own statement." });
      return;
    }

    const ledger = await prisma.karigarMetalLedger.findMany({
      where: { tenantId, karigarId: karigar.id, isCancelled: false },
      orderBy: { createdAt: "desc" },
    });

    const khataBal = decNum(karigar.fineGoldKhata);
    const jobMatBal = decNum(karigar.jobMaterialBalance);

    let khataStatus = "BALANCED";
    if (khataBal > 0) khataStatus = "SHOP_OWES_KARIGAR";
    else if (khataBal < 0) khataStatus = "KARIGAR_OWES_SHOP";

    res.json({
      karigar: serializeKarigar(karigar),
      fineGoldKhata: khataBal,
      jobMaterialBalance: jobMatBal,
      khataStatus,
      ledger: ledger.map(serializeKarigarMetalLedger),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const settleKarigarKhata = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    if (!isUuid(id)) {
      res.status(400).json({ error: "Invalid Karigar UUID" });
      return;
    }

    const {
      metalType = "Gold",
      settlementAmount,
      settlementType,
      paymentMode = "PHYSICAL_GOLD",
      narration = "",
    } = req.body;

    const goldRatePerGram = roundCash(Number(req.body.goldRatePerGram) > 0 ? req.body.goldRatePerGram : 0);
    const amt = roundMetal(settlementAmount);
    if (amt.lte(0) || !settlementType) {
      res.status(400).json({ error: "settlementAmount (grams) and settlementType are required" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const karigar = await tx.karigar.findFirst({ where: { id, tenantId } });
      if (!karigar) {
        throw new Error("Karigar not found");
      }

      const prevKhata = toDec(karigar.fineGoldKhata);
      const prevJobMat = toDec(karigar.jobMaterialBalance);

      const khataDelta = settlementType === "PAY_KARIGAR" ? amt.negated() : amt;
      const newKhata = roundMetal(addDec(prevKhata, khataDelta));

      const updatedKarigar = await tx.karigar.update({
        where: { id: karigar.id },
        data: { fineGoldKhata: newKhata },
      });

      const vNo = await SequenceService.nextVoucherNumber(tenantId, "STL", tx);
      const direction = settlementType === "PAY_KARIGAR" ? "DEBIT" : "CREDIT";

      const ledgerDoc = await tx.karigarMetalLedger.create({
        data: {
          tenantId,
          karigarId: karigar.id,
          karigarName: karigar.name,
          voucherNo: vNo,
          transactionType: "METAL_SETTLEMENT",
          direction,
          metalType: String(metalType),
          grossWeight: amt,
          fineWeight: amt,
          tunch: toDec(99.9),
          quantity: khataDelta,
          previousKhataBalance: prevKhata,
          khataBalanceAfter: newKhata,
          previousJobMaterialBalance: prevJobMat,
          jobMaterialBalanceAfter: prevJobMat,
          description: narration || `Khata Settlement: ${settlementType} ${decNum(amt)}g fine gold via ${paymentMode}`,
          createdBy: req.user?.name || "System Admin",
        },
      });

      if (paymentMode === "PHYSICAL_GOLD") {
        const vaultLot = await tx.inventoryLot.findFirst({
          where: { tenantId, isActive: true, status: { in: ["In Vault", "In Stock"] } },
          orderBy: { createdAt: "desc" },
        });
        if (vaultLot) {
          const mType = settlementType === "PAY_KARIGAR" ? "KARIGAR_ISSUE" : "KARIGAR_RESTOCK";
          await InventoryService.recordMovement(
            {
              tenantId,
              productId: vaultLot.id,
              movementType: mType,
              referenceType: "SETTLEMENT",
              referenceId: vNo,
              quantity: 0,
              grossWeight: decNum(amt),
              netWeight: decNum(amt),
              rate: decNum(goldRatePerGram),
              totalValue: decNum(roundCash(mulDec(amt, goldRatePerGram))),
              locationId: vaultLot.locationId || "MAIN_VAULT",
              locationName: vaultLot.warehouse || "HQ Vault",
              userName: req.user?.name || "System Admin",
              remarks: `Physical gold settlement ${settlementType} (${decNum(amt)}g) for Karigar ${karigar.name}`,
              allowNegativeStock: true,
            },
            tx
          );
        }
      }

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "SETTLEMENT",
          module: "KARIGAR",
          recordId: vNo,
          recordTitle: `Karigar Khata Settlement ${karigar.name}`,
          newValue: serializeKarigarMetalLedger(ledgerDoc),
          notes: `Settled ${decNum(amt)}g (${settlementType}) for ${karigar.name}`,
        },
        tx
      );

      return { karigar: updatedKarigar, ledgerDoc };
    });

    res.json({
      message: `Khata settled successfully for Karigar ${result.karigar.name}`,
      karigar: serializeKarigar(result.karigar),
      settlementLedger: serializeKarigarMetalLedger(result.ledgerDoc),
    });
  } catch (error) {
    console.error("[settleKarigarKhata Error]", error);
    const msg = (error as Error).message;
    res.status(msg.includes("not found") ? 404 : 400).json({ error: msg });
  }
};
