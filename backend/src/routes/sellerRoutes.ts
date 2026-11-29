import { Router } from "express";
import { SellerController } from "../controllers/sellerController";
import { authMiddleware, roleMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

// Open registration for customers seeking to become vendors
router.post("/register", SellerController.registerSeller);

// Role-protected seller routes
router.use(roleMiddleware(["seller", "admin", "super_admin"]));

router.get("/dashboard", SellerController.getDashboard);
router.get("/products", SellerController.getProducts);
router.post("/products", SellerController.createProduct);
router.post("/products/bulk", SellerController.bulkUploadProducts);
router.get("/orders", SellerController.getOrders);
router.post("/orders/:orderId/ship", SellerController.updateShipmentStatus);
router.get("/orders/:orderId/invoice", SellerController.getInvoice);
router.post("/ads", SellerController.setupAds);
router.get("/coupons", SellerController.getCoupons);
router.post("/coupons", SellerController.createCoupon);

export default router;
