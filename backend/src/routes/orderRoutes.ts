import { Router } from "express";
import { OrderController } from "../controllers/orderController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

router.get("/", OrderController.getOrders);
router.get("/wallet", OrderController.getWallet);
router.get("/coupons/apply", OrderController.applyCoupon);
router.get("/:id", OrderController.getOrderById);
router.post("/", OrderController.createOrder);
router.post("/checkout-session", OrderController.checkoutSession);
router.post("/:id/cancel", OrderController.cancelOrder);
router.post("/:id/return", OrderController.returnOrder);

export default router;
