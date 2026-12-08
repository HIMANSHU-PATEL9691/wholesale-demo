import { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { LedgerService } from "../services/LedgerService";

export const seedDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    await BootstrapService.ensureDefaults();

    await LedgerService.logAudit({
      tenantId,
      user: req.user?.name || "System Admin",
      userId: req.user?.userId || "",
      role: req.user?.role || "ADMIN",
      action: "SEED",
      module: "SYSTEM",
      recordId: tenantId,
      recordTitle: "Master Setup Verification",
      notes: "Ensured idempotent master defaults (locations, metal rates, expense heads, admin user).",
    });

    res.json({ message: "Successfully seeded master setup! Ledger is clean and waiting for user transactions." });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const clearDatabase = async (req: Request, res: Response): Promise<void> => {
  try {
    if (process.env.NODE_ENV === "production" && req.body?.confirm !== "CLEAR_PRODUCTION_DATA") {
      res.status(403).json({
        error: "Database wipe is blocked in production unless explicitly confirmed with confirm='CLEAR_PRODUCTION_DATA'.",
      });
      return;
    }

    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));

    await prisma.$transaction(async (tx) => {
      // Child-to-parent deletion preserving FK RESTRICT constraints
      await tx.ledgerInvoiceAllocation.deleteMany({ where: { ledgerEntry: { tenantId } } });
      await tx.ledgerEntry.deleteMany({ where: { tenantId } });
      await tx.universalLedgerEntry.deleteMany({ where: { tenantId } });

      await tx.karigarMetalLedger.deleteMany({ where: { tenantId } });
      await tx.karigarVoucherItem.deleteMany({ where: { voucher: { tenantId } } });
      await tx.karigarVoucher.deleteMany({ where: { tenantId } });

      await tx.jobworkStone.deleteMany({ where: { jobwork: { tenantId } } });
      await tx.jobworkStageChallan.deleteMany({ where: { jobwork: { tenantId } } });
      await tx.jobworkStage.deleteMany({ where: { jobwork: { tenantId } } });
      await tx.jobwork.deleteMany({ where: { tenantId } });

      await tx.invoiceSettlement.deleteMany({ where: { invoice: { tenantId } } });
      await tx.invoiceItem.deleteMany({ where: { invoice: { tenantId } } });
      await tx.invoice.deleteMany({ where: { tenantId } });

      await tx.purchaseMetalSettlement.deleteMany({ where: { purchaseOrder: { tenantId } } });
      await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrder: { tenantId } } });
      await tx.purchaseOrder.deleteMany({ where: { tenantId } });

      await tx.stockTransferItem.deleteMany({ where: { transfer: { tenantId } } });
      await tx.stockTransfer.deleteMany({ where: { tenantId } });
      await tx.stockAdjustment.deleteMany({ where: { tenantId } });
      await tx.stockMovement.deleteMany({ where: { tenantId } });
      await tx.inventoryLot.deleteMany({ where: { tenantId } });

      await tx.notification.deleteMany({ where: { tenantId } });
      await tx.auditLog.deleteMany({ where: { tenantId } });

      await tx.customer.deleteMany({ where: { tenantId } });
      await tx.supplier.deleteMany({ where: { tenantId } });
      await tx.user.deleteMany({ where: { tenantId, role: "KARIGAR" } });
      await tx.karigar.deleteMany({ where: { tenantId } });
      await tx.documentSequence.deleteMany({ where: { tenantId } });
    }, { timeout: 20000 });

    await BootstrapService.ensureDefaults();

    res.json({ message: "All tenant transactions and master party records cleared and defaults restored successfully" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
