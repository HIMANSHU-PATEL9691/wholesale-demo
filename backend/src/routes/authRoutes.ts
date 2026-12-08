import { Router } from "express";
import { login, getMe, createUser, listUsers, changePassword } from "../controllers/authController";
import { authenticate, requireRole } from "../middleware/authMiddleware";

const router = Router();

router.post("/login", login);
router.get("/me", authenticate, getMe);
router.post("/change-password", authenticate, changePassword);
router.get("/users", authenticate, requireRole("ADMIN"), listUsers);
router.post("/users", authenticate, requireRole("ADMIN"), createUser);

export default router;
