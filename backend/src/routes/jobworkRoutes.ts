import { Router } from "express";
import { getJobworks, createJobwork, updateJobwork, deleteJobwork } from "../controllers/jobworkController";

const router = Router();

router.get("/", getJobworks);
router.post("/", createJobwork);
router.put("/:id", updateJobwork);
router.delete("/:id", deleteJobwork);

export default router;
