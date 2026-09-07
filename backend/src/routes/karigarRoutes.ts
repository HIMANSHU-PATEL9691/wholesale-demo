import { Router } from "express";
import {
  getKarigars,
  createKarigar,
  updateKarigar,
  deleteKarigar,
  getKarigarLedger,
  getKarigarWipSummary,
  getKarigarProfile,
} from "../controllers/karigarController";

const router = Router();

router.get("/", getKarigars);
router.get("/wip-summary", getKarigarWipSummary);
router.get("/:id/profile", getKarigarProfile);
router.get("/:id/ledger", getKarigarLedger);
router.post("/", createKarigar);
router.put("/:id", updateKarigar);
router.delete("/:id", deleteKarigar);

export default router;

