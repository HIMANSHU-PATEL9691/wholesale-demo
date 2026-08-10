import { Router } from "express";
import { getLedgerEntries, createLedgerEntry, deleteLedgerEntry } from "../controllers/ledgerController";

const router = Router();

router.get("/", getLedgerEntries);
router.post("/", createLedgerEntry);
router.delete("/:id", deleteLedgerEntry);

export default router;
