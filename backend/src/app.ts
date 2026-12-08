import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import { ensureDBConnected, checkDatabaseHealth } from "./config/prisma";
import { authenticate, requireRole } from "./middleware/authMiddleware";
import {
  validateBody,
  requireStaffForWrites,
  requireAdminForClearProfile,
  customerCreateSchema,
  supplierCreateSchema,
  karigarCreateSchema,
  metalRateUpdateSchema,
  invoiceCreateSchema,
  purchaseOrderCreateSchema,
} from "./middleware/validate";

import authRoutes from "./routes/authRoutes";
import customerRoutes from "./routes/customerRoutes";
import orderRoutes from "./routes/orderRoutes";
import invoiceRoutes from "./routes/invoiceRoutes";
import inventoryRoutes from "./routes/inventoryRoutes";
import supplierRoutes from "./routes/supplierRoutes";
import karigarRoutes from "./routes/karigarRoutes";
import ledgerRoutes from "./routes/ledgerRoutes";
import metalRateRoutes from "./routes/metalRateRoutes";
import notificationRoutes from "./routes/notificationRoutes";
import seedRoutes from "./routes/seedRoutes";
import jobworkRoutes from "./routes/jobworkRoutes";
import karigarVoucherRoutes from "./routes/karigarVoucherRoutes";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "15mb" }));

  // Ensure PostgreSQL connection on incoming API calls
  app.use(async (_req: Request, res: Response, next: NextFunction) => {
    const ok = await ensureDBConnected();
    if (!ok) {
      res.status(503).json({
        error: "Database connection unavailable. Please verify PostgreSQL service and DATABASE_URL.",
      });
      return;
    }
    next();
  });

  // Public Health & Authentication routes
  app.get("/api/health", async (_req: Request, res: Response) => {
    const health = await checkDatabaseHealth();
    res.status(health.connected ? 200 : 503).json({
      status: health.connected ? "ok" : "error",
      dbStatus: health.connected ? "Connected" : "Disconnected",
      database: health.database,
      latencyMs: health.latencyMs,
      ...(health.error ? { error: health.error } : {}),
      message: "Aurum Wholesale Jewellery ERP API Running (PostgreSQL + Prisma)",
    });
  });

  app.use("/api/auth", authRoutes);

  // Admin-only seed/reset endpoint
  app.use("/api/seed", authenticate, requireRole("ADMIN"), seedRoutes);

  // Staff / Admin protected operational & accounting endpoints
  app.post("/api/customers", authenticate, requireRole("ADMIN", "STAFF"), validateBody(customerCreateSchema));
  app.use("/api/customers", authenticate, requireRole("ADMIN", "STAFF"), customerRoutes);

  app.post("/api/suppliers", authenticate, requireRole("ADMIN", "STAFF"), validateBody(supplierCreateSchema));
  app.use("/api/suppliers", authenticate, requireRole("ADMIN", "STAFF"), supplierRoutes);

  app.post("/api/orders", authenticate, requireRole("ADMIN", "STAFF"), validateBody(purchaseOrderCreateSchema));
  app.use("/api/orders", authenticate, requireRole("ADMIN", "STAFF"), orderRoutes);

  app.post("/api/invoices", authenticate, requireRole("ADMIN", "STAFF"), validateBody(invoiceCreateSchema));
  app.use("/api/invoices", authenticate, requireRole("ADMIN", "STAFF"), invoiceRoutes);

  app.use("/api/inventory", authenticate, requireRole("ADMIN", "STAFF"), inventoryRoutes);
  app.use("/api/ledger", authenticate, requireRole("ADMIN", "STAFF"), ledgerRoutes);

  // Karigar-accessible (read-only self-scoped for KARIGAR; ADMIN/STAFF for writes)
  app.post("/api/karigars", authenticate, requireRole("ADMIN", "STAFF"), validateBody(karigarCreateSchema));
  app.use(
    "/api/karigars",
    authenticate,
    requireRole("ADMIN", "STAFF", "KARIGAR"),
    requireAdminForClearProfile,
    requireStaffForWrites,
    karigarRoutes
  );

  app.use(
    "/api/karigar-vouchers",
    authenticate,
    requireRole("ADMIN", "STAFF", "KARIGAR"),
    requireStaffForWrites,
    karigarVoucherRoutes
  );

  app.use(
    "/api/jobworks",
    authenticate,
    requireRole("ADMIN", "STAFF", "KARIGAR"),
    requireStaffForWrites,
    jobworkRoutes
  );

  app.post("/api/metal-rates", authenticate, requireRole("ADMIN", "STAFF"), validateBody(metalRateUpdateSchema));
  app.use(
    "/api/metal-rates",
    authenticate,
    requireRole("ADMIN", "STAFF", "KARIGAR"),
    requireStaffForWrites,
    metalRateRoutes
  );

  app.use("/api/notifications", authenticate, requireRole("ADMIN", "STAFF", "KARIGAR"), notificationRoutes);

  return app;
}

export default createApp;
