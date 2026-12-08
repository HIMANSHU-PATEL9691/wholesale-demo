import { Router } from "express";
import {
  getPurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
} from "../controllers/orderController";

const router = Router();

router.get("/purchase", getPurchaseOrders);
router.post("/purchase", createPurchaseOrder);
router.put("/purchase/:id", updatePurchaseOrder);
router.delete("/purchase/:id", deletePurchaseOrder);

export default router;
