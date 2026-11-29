import { Router } from "express";
import { AdminController } from "../controllers/adminController";
import { authMiddleware, roleMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware, roleMiddleware(["admin", "super_admin"]));

router.get("/stats", AdminController.getDashboardStats);

router.get("/users", AdminController.getUsers);
router.put("/users/:userId/role", AdminController.updateUserRole);
router.put("/users/:userId/status", AdminController.updateUserStatus);
router.put("/users/:userId/verify", AdminController.verifyUser);

router.get("/sellers", AdminController.getSellers);
router.put("/sellers/:sellerId/status", AdminController.updateSellerStatus);

router.get("/products/pending", AdminController.getPendingProducts);
router.put("/products/:productId/status", AdminController.updateProductStatus);

router.get("/logs", AdminController.getAuditLogs);

export default router;
