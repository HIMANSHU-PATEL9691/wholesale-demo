import { Router } from "express";
import { getSuppliers, getSupplierById, createSupplier, updateSupplier, deleteSupplier, recordSupplierSettlement } from "../controllers/supplierController";

const router = Router();

router.get("/", getSuppliers);
router.post("/settlement", recordSupplierSettlement);
router.post("/:id/settlement", recordSupplierSettlement);
router.get("/:id", getSupplierById);
router.post("/", createSupplier);
router.put("/:id", updateSupplier);
router.delete("/:id", deleteSupplier);

export default router;
