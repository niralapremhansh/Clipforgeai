import { Router } from "express";
import { UserController } from "../controllers/userController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

router.get("/me", UserController.getProfile);
router.patch("/me", UserController.updateProfile);

router.get("/addresses", UserController.listAddresses);
router.post("/addresses", UserController.addAddress);
router.put("/addresses/:addressId", UserController.updateAddress);
router.delete("/addresses/:addressId", UserController.deleteAddress);
router.put("/addresses/:addressId/default", UserController.setDefaultAddress);

router.get("/notifications", UserController.listNotifications);
router.patch("/notifications/:notificationId/read", UserController.markNotificationRead);

router.get("/security", UserController.getSecuritySummary);
router.delete("/security/sessions/:sessionId", UserController.revokeSession);

export default router;
