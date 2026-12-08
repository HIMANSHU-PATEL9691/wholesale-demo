import { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { isUuid } from "../utils/decimal";
import { serializeNotification } from "../utils/serializer";

export const getNotifications = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const items = await prisma.notification.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });
    res.json(items.map(serializeNotification));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { title, body, message, tone, category, priority, isRead } = req.body;
    const resolvedTitle = String(title || "System Notification").trim();
    const resolvedBody = String(body || message || resolvedTitle).trim();

    const saved = await prisma.notification.create({
      data: {
        tenantId,
        userId: req.user?.userId || null,
        title: resolvedTitle,
        body: resolvedBody,
        tone: String(tone || "info"),
        category: String(category || "System"),
        priority: String(priority || "Normal"),
        isRead: Boolean(isRead),
      },
    });
    res.status(201).json(serializeNotification(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    let existing = null;
    if (isUuid(id)) {
      existing = await prisma.notification.findFirst({ where: { id, tenantId } });
    }
    if (!existing) {
      existing = await prisma.notification.findFirst({ where: { tenantId, title: id } });
    }

    if (!existing) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }

    const deleted = await prisma.notification.delete({ where: { id: existing.id } });
    res.json({ message: "Notification deleted", deleted: serializeNotification(deleted) });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
