import { Router } from "express";
import {
  getVouchers,
  createIssueVoucher,
  createReceiveVoucher,
  getKarigarRegisterReport,
} from "../controllers/karigarVoucherController";

const router = Router();

router.get("/", getVouchers);
router.post("/issue", createIssueVoucher);
router.post("/receive", createReceiveVoucher);
router.get("/register-report", getKarigarRegisterReport);

export default router;
