import { Router } from "express";
import { ProductController } from "../controllers/productController";
import { authMiddleware, roleMiddleware } from "../middleware/authMiddleware";

const router = Router();

// Public routes
router.get("/", ProductController.getAllProducts);
router.get("/suggestions", ProductController.getSuggestions);
router.get("/compare", ProductController.compareProducts);
router.post("/generate-description", authMiddleware, roleMiddleware(["seller", "admin", "super_admin"]), ProductController.generateDescription);
router.get("/:id", ProductController.getProductById);

// Protected routes (Customer & above)
router.post("/:id/reviews", authMiddleware, ProductController.addReview);
router.post("/:id/questions", authMiddleware, ProductController.addQuestion);

// Protected routes (Seller / Admin)
router.post("/:id/questions/:qnaId/answer", authMiddleware, roleMiddleware(["seller", "admin", "super_admin"]), ProductController.answerQuestion);

export default router;
