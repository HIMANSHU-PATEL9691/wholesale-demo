import { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { LedgerService } from "../services/LedgerService";
import { toDec, roundCash, roundPurity } from "../utils/decimal";
import { serializeMetalRate } from "../utils/serializer";

export const getMetalRates = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    let rates = await prisma.metalRate.findMany({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
    });

    if (rates.length === 0) {
      await BootstrapService.ensureDefaults();
      rates = await prisma.metalRate.findMany({
        where: { tenantId },
        orderBy: { createdAt: "asc" },
      });
    }

    res.json(rates.map(serializeMetalRate));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const updateMetalRate = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { metal, rate, locked, purity, unit, change } = req.body;

    if (!metal || typeof metal !== "string" || !metal.trim()) {
      res.status(400).json({ error: "Metal name is required" });
      return;
    }

    const updatedTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.metalRate.findUnique({
        where: { tenantId_metal: { tenantId, metal: metal.trim() } },
      });

      let saved;
      if (existing) {
        const nextRate = rate !== undefined ? roundCash(rate) : existing.rate;
        const rateDiff = change !== undefined ? toDec(change) : nextRate.minus(existing.rate);
        saved = await tx.metalRate.update({
          where: { id: existing.id },
          data: {
            rate: nextRate,
            locked: locked !== undefined ? Boolean(locked) : existing.locked,
            purity: purity !== undefined ? roundPurity(purity) : existing.purity,
            unit: unit || existing.unit,
            change: rateDiff,
            updated: updatedTime,
          },
        });
      } else {
        saved = await tx.metalRate.create({
          data: {
            tenantId,
            metal: metal.trim(),
            rate: roundCash(rate || 0),
            purity: roundPurity(purity || 99.9),
            unit: unit || "per g",
            change: toDec(change || 0),
            locked: Boolean(locked),
            updated: updatedTime,
          },
        });
      }

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "UPDATE",
          module: "METAL_RATES",
          recordId: saved.id,
          recordTitle: saved.metal,
          oldValue: existing ? serializeMetalRate(existing) : null,
          newValue: serializeMetalRate(saved),
          notes: `Updated live rate for ${saved.metal} to ₹${saved.rate}`,
        },
        tx
      );

      return saved;
    });

    res.json(serializeMetalRate(result));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};
