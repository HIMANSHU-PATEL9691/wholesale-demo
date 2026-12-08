import { Router } from "express";
import {
  getLots,
  getLotById,
  createLot,
  updateLot,
  deleteLot,
  getInventoryLedger,
  getProductStockLedger,
  createStockAdjustment,
  createStockTransfer,
  receiveStockTransfer,
  getStockTransfers,
  getStockValuation,
  getLowStockItems,
  getDeadStockItems,
  getLocations,
  createLocation,
  recalculateInventory,
  importOpeningStock,
  getAuditLog,
  deleteStockMovement,
} from "../controllers/inventoryController";

const router = Router();

// Specialized Sub-routes (must come BEFORE parameterized /:id routes)
router.get("/ledger", getInventoryLedger);
router.delete("/movements/:id", deleteStockMovement);
router.get("/valuation", getStockValuation);
router.get("/low-stock", getLowStockItems);
router.get("/dead-stock", getDeadStockItems);
router.get("/locations", getLocations);
router.post("/locations", createLocation);
router.post("/adjustment", createStockAdjustment);
router.post("/transfer", createStockTransfer);
router.get("/transfers", getStockTransfers);
router.post("/transfers/:id/receive", receiveStockTransfer);
router.post("/recalculate", recalculateInventory);
router.post("/import", importOpeningStock);
router.get("/audit-log", getAuditLog);

// Standard CRUD & Product-Specific Routes
router.get("/", getLots);
router.post("/", createLot);
router.get("/:id", getLotById);
router.get("/:id/ledger", getProductStockLedger);
router.put("/:id", updateLot);
router.delete("/:id", deleteLot);

export default router;
