import { Router } from "express";
import {
  getLedgerEntries,
  getCustomerKhata,
  createJamaVoucher,
  createDiyaVoucher,
  createGoldJamaVoucher,
  createGoldDiyaVoucher,
  createBhaavKaatVoucher,
  createGiveGoldItemVoucher,
  createTransactionVoucher,
  createPaymentSettlementVoucher,
  cancelLedgerEntry,
  getCustomerStatement,
  getCustomerReports,
  createLedgerEntry,
  deleteLedgerEntry,
  getUniversalLedgerController,
  reconcileUniversalLedgerController,
  getAuditTrailController,
  createSilverJamaVoucher,
  createSilverDiyaVoucher,
  createMixedSettlementVoucher,
  reverseLedgerEntry,
  reconcileCustomerController,
} from "../controllers/ledgerController";

const router = Router();

router.get("/universal", getUniversalLedgerController);
router.get("/reconcile", reconcileUniversalLedgerController);
router.get("/reconcile-customer/:customerId", reconcileCustomerController);
router.get("/audit-trail", getAuditTrailController);

router.get("/", getLedgerEntries);
router.get("/khata/:partyName?", getCustomerKhata);
router.get("/statement/:partyName?", getCustomerStatement);
router.get("/reports", getCustomerReports);

router.post("/jama", createJamaVoucher);
router.post("/diya", createDiyaVoucher);
router.post("/gold-jama", createGoldJamaVoucher);
router.post("/gold-diya", createGoldDiyaVoucher);
router.post("/silver-jama", createSilverJamaVoucher);
router.post("/silver-diya", createSilverDiyaVoucher);
router.post("/mixed-settlement", createMixedSettlementVoucher);
router.post("/bhaav-kaat", createBhaavKaatVoucher);
router.post("/payment-settlement", createPaymentSettlementVoucher);
router.post("/give-gold-item", createGiveGoldItemVoucher);
router.post("/transaction", createTransactionVoucher);
router.post("/:id/reverse", reverseLedgerEntry);
router.post("/", createLedgerEntry);

router.put("/:id/cancel", cancelLedgerEntry);
router.delete("/:id", deleteLedgerEntry);

export default router;
