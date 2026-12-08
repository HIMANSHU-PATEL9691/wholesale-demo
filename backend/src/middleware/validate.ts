import { Request, Response, NextFunction } from "express";
import { z, ZodSchema } from "zod";
import { requireRole } from "./authMiddleware";

export function validateBody(schema: ZodSchema<any>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
      res.status(400).json({ error: msg || "Invalid request payload" });
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function requireStaffForWrites(req: Request, res: Response, next: NextFunction): void {
  if (req.method === "GET" || req.method === "HEAD") {
    next();
    return;
  }
  requireRole("ADMIN", "STAFF")(req, res, next);
}

export function requireAdminForClearProfile(req: Request, res: Response, next: NextFunction): void {
  if (req.method === "POST" && req.path.endsWith("/clear-profile")) {
    requireRole("ADMIN")(req, res, next);
    return;
  }
  next();
}

export const customerCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Customer / account name is required"),
  })
  .passthrough();

export const supplierCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Supplier name is required"),
  })
  .passthrough();

export const karigarCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Karigar name is required"),
  })
  .passthrough();

export const metalRateUpdateSchema = z
  .object({
    metal: z.string().trim().min(1, "Metal name is required"),
    rate: z.coerce.number().min(0).optional(),
    locked: z.boolean().optional(),
  })
  .passthrough();

export const invoiceCreateSchema = z
  .object({
    items: z.array(z.any()).optional(),
    total: z.coerce.number().optional(),
  })
  .passthrough();

export const purchaseOrderCreateSchema = z
  .object({
    supplier: z.string().trim().min(1, "Supplier is required").optional(),
    items: z.array(z.any()).optional(),
  })
  .passthrough();
