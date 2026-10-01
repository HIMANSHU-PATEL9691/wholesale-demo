import { Router } from "express";
import {
  getKarigars,
  createKarigar,
  updateKarigar,
  deleteKarigar,
  getKarigarLedger,
  getKarigarWipSummary,
  getKarigarProfile,
  getKarigarStatement,
  settleKarigarKhata,
  clearKarigarProfile,
} from "../controllers/karigarController";

const router = Router();

router.get("/", getKarigars);
router.get("/wip-summary", getKarigarWipSummary);
router.get("/:id/profile", getKarigarProfile);
router.get("/:id/statement", getKarigarStatement);
router.get("/:id/ledger", getKarigarLedger);
router.post("/", createKarigar);
router.post("/:id/settle-khata", settleKarigarKhata);
router.post("/:id/clear-profile", clearKarigarProfile);
router.put("/:id", updateKarigar);
router.delete("/:id", deleteKarigar);

export default router;


