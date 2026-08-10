import { Router } from "express";
import { getLots, createLot, updateLot, deleteLot } from "../controllers/inventoryController";

const router = Router();

router.get("/", getLots);
router.post("/", createLot);
router.put("/:id", updateLot);
router.delete("/:id", deleteLot);

export default router;
