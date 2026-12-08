import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";
import { BootstrapService } from "../services/BootstrapService";
import { getJwtSecret, getRequestTenantId } from "../middleware/authMiddleware";
import { LedgerService } from "../services/LedgerService";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  mode: z.enum(["admin", "karigar"]).optional(),
  tenantCode: z.string().trim().optional(),
});

const createUserSchema = z.object({
  username: z.string().trim().min(2).max(128),
  password: z.string().min(6).max(128),
  name: z.string().trim().min(1).max(255),
  role: z.enum(["ADMIN", "STAFF", "KARIGAR"]).default("STAFF"),
  karigarId: z.string().uuid().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(128),
});

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid login payload" });
      return;
    }

    const { username, password, mode, tenantCode } = parsed.data;
    const tenantId = await BootstrapService.resolveTenantId(tenantCode || "default-tenant");

    const user = await prisma.user.findUnique({
      where: {
        tenantId_username: {
          tenantId,
          username: username.toLowerCase(),
        },
      },
      include: {
        karigar: {
          select: {
            id: true,
            code: true,
            name: true,
            specialization: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ error: "Invalid username or password." });
      return;
    }

    if (mode === "karigar" && user.role !== "KARIGAR") {
      res.status(403).json({ error: "Please use the Admin / Staff login tab for this account." });
      return;
    }

    if (mode === "admin" && user.role === "KARIGAR") {
      res.status(403).json({ error: "Please use the Karigar Portal login tab for artisan accounts." });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid username or password." });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const expiresIn = (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"];
    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: user.tenantId,
        username: user.username,
        role: user.role,
      },
      getJwtSecret(),
      { expiresIn }
    );

    await LedgerService.logAudit({
      tenantId: user.tenantId,
      user: user.name,
      userId: user.id,
      role: user.role,
      action: "LOGIN",
      module: "AUTH",
      recordId: user.id,
      recordTitle: user.username,
      ipAddress: req.ip || "127.0.0.1",
      notes: `${user.role} login succeeded`,
    });

    res.json({
      token,
      user: {
        id: user.id,
        _id: user.id,
        tenantId: user.tenantId,
        username: user.username,
        name: user.name,
        role: user.role === "KARIGAR" ? "karigar" : user.role.toLowerCase(),
        rbacRole: user.role,
        karigarId: user.karigarId,
        code: user.karigar?.code || undefined,
        specialization: user.karigar?.specialization || undefined,
        loginTime: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: {
      id: true,
      tenantId: true,
      username: true,
      name: true,
      role: true,
      karigarId: true,
      isActive: true,
      lastLoginAt: true,
      karigar: {
        select: { id: true, code: true, name: true, specialization: true },
      },
    },
  });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    ...user,
    _id: user.id,
    role: user.role === "KARIGAR" ? "karigar" : user.role.toLowerCase(),
    rbacRole: user.role,
    code: user.karigar?.code,
    specialization: user.karigar?.specialization,
  });
};

export const createUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = getRequestTenantId(req);
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid user data" });
      return;
    }

    const { username, password, name, role, karigarId } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.user.create({
      data: {
        tenantId,
        username: username.toLowerCase(),
        passwordHash,
        name,
        role: role as UserRole,
        karigarId: karigarId || null,
      },
      select: {
        id: true,
        tenantId: true,
        username: true,
        name: true,
        role: true,
        karigarId: true,
        isActive: true,
        createdAt: true,
      },
    });

    res.status(201).json({ ...created, _id: created.id });
  } catch (err: any) {
    if (err.code === "P2002") {
      res.status(409).json({ error: "Username already exists in this tenant." });
      return;
    }
    res.status(400).json({ error: err.message });
  }
};

export const listUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = getRequestTenantId(req);
    const users = await prisma.user.findMany({
      where: { tenantId },
      select: {
        id: true,
        tenantId: true,
        username: true,
        name: true,
        role: true,
        karigarId: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(users.map((u) => ({ ...u, _id: u.id })));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid payload" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.userId } });
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      res.status(400).json({ error: "Current password is incorrect" });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    res.json({ message: "Password updated successfully" });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
};
