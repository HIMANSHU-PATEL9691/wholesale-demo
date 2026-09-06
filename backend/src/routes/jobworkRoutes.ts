import { Router } from "express";
import {
  getJobworks,
  createJobwork,
  updateJobwork,
  deleteJobwork,
  addStageChallan,
  settleKarigarLabour,
} from "../controllers/jobworkController";

const router = Router();

router.get("/", getJobworks);
router.post("/", createJobwork);
router.post("/settle-labour", settleKarigarLabour);
router.post("/:id/stage-challan", addStageChallan);
router.put("/:id", updateJobwork);
router.delete("/:id", deleteJobwork);

export default router;
