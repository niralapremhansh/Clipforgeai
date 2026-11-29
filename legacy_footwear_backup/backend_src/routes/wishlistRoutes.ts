import { Router } from "express";
import { WishlistController } from "../controllers/wishlistController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.use(authMiddleware);

router.get("/", WishlistController.getWishlist);
router.post("/items", WishlistController.addItem);
router.delete("/items/:productId", WishlistController.removeItem);

export default router;
