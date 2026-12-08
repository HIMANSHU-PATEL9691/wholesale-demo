import { Router } from "express";
import {
  getVouchers,
  createIssueVoucher,
  createReceiveVoucher,
  getKarigarRegisterReport,
  deleteVoucher,
  createMultiKarigarProductionSettle,
} from "../controllers/karigarVoucherController";

const router = Router();

router.get("/", getVouchers);
router.post("/issue", createIssueVoucher);
router.post("/receive", createReceiveVoucher);
router.post("/multi-karigar-settle", createMultiKarigarProductionSettle);
router.get("/register-report", getKarigarRegisterReport);
router.delete("/:id", deleteVoucher);

export default router;

