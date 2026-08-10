import { Router } from "express";
import { getKarigars, createKarigar, deleteKarigar } from "../controllers/karigarController";

const router = Router();

router.get("/", getKarigars);
router.post("/", createKarigar);
router.delete("/:id", deleteKarigar);

export default router;
