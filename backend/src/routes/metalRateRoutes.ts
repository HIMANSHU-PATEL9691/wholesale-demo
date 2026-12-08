import { Router } from "express";
import { getMetalRates, updateMetalRate } from "../controllers/metalRateController";

const router = Router();

router.get("/", getMetalRates);
router.put("/", updateMetalRate);

export default router;
