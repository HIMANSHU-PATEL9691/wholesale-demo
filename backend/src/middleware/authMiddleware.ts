import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";

export interface AuthenticatedUser {
  userId: string;
  tenantId: string;
  username: string;
  name: string;
  role: UserRole;
  karigarId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      tenantId?: string;
    }
  }
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET environment variable must be configured (min 16 chars).");
  }
  return secret;
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!token) {
      res.status(401).json({ error: "Authentication required. Missing Bearer token." });
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret()) as {
      userId: string;
      tenantId: string;
      username: string;
      role: UserRole;
    };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: { tenant: { select: { isActive: true } } },
    });

    if (!user || !user.isActive || !user.tenant?.isActive) {
      res.status(401).json({ error: "Invalid or inactive user session." });
      return;
    }

    if (user.tenantId !== decoded.tenantId) {
      res.status(403).json({ error: "Tenant mismatch." });
      return;
    }

    req.user = {
      userId: user.id,
      tenantId: user.tenantId,
      username: user.username,
      name: user.name,
      role: user.role,
      karigarId: user.karigarId,
    };
    req.tenantId = user.tenantId;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired authentication token." });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Access denied. Required role: ${roles.join(" or ")}.` });
      return;
    }
    next();
  };
}

export function getRequestTenantId(req: Request): string {
  if (req.tenantId) return req.tenantId;
  if (req.user?.tenantId) return req.user.tenantId;
  throw new Error("Authenticated tenant context is missing.");
}
