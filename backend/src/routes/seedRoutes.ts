import { Router } from "express";
import { seedDatabase, clearDatabase } from "../controllers/seedController";

const router = Router();

router.post("/", seedDatabase);
router.get("/", seedDatabase);
router.delete("/", clearDatabase);

export default router;
