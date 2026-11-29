import { Router } from "express";
import { CartController } from "../controllers/cartController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

router.get("/", CartController.getCart);
router.post("/items", CartController.addItem);
router.patch("/items/:productId", CartController.updateItem);
router.delete("/items/:productId", CartController.removeItem);
router.delete("/", CartController.clearCart);

export default router;
