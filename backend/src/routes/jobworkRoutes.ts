import { Router } from "express";
import {
  getJobworks,
  createJobwork,
  updateJobwork,
  deleteJobwork,
  addStageChallan,
  settleKarigarLabour,
  issueMetalFromInventory,
  advanceJobworkStage,
  completeAndRestockJobwork,
  issueJobwork,
  addMetalToJob,
  subtractMetalFromJob,
  handoverJobwork,
  receiveJobworkToVault,
  getJobworkReconciliation,
  syncAllJobs,
} from "../controllers/jobworkController";

const router = Router();

router.get("/", getJobworks);
router.post("/sync-all", syncAllJobs);
router.get("/reconciliation/:id", getJobworkReconciliation);
router.post("/", createJobwork);
router.post("/issue", issueJobwork);
router.post("/issue-from-inventory", issueMetalFromInventory);
router.post("/settle-labour", settleKarigarLabour);
router.post("/:id/add-metal", addMetalToJob);
router.post("/:id/subtract-metal", subtractMetalFromJob);
router.post("/:id/handover", handoverJobwork);
router.post("/:id/receive-vault", receiveJobworkToVault);
router.post("/:id/stage-challan", addStageChallan);
router.put("/:id/advance-stage", advanceJobworkStage);
router.post("/:id/complete-and-restock", completeAndRestockJobwork);
router.put("/:id", updateJobwork);
router.delete("/:id", deleteJobwork);

export default router;

