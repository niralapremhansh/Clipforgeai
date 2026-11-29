import { Response } from "express";
import { AuthenticatedRequest } from "../middleware/authMiddleware";
import { ProductRepository } from "../models/productModel";
import { WishlistRepository } from "../models/miscModel";

function requireUser(req: AuthenticatedRequest, res: Response): string | undefined {
  if (!req.user) {
    res.status(401).json({ message: "Auth required." });
    return undefined;
  }
  return req.user.id;
}

export class WishlistController {
  static getWishlist(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    res.status(200).json(WishlistRepository.getByUserId(userId));
  }

  static addItem(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ message: "productId is required." });
    }

    const product = ProductRepository.getById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const wishlist = WishlistRepository.getByUserId(userId);
    if (!wishlist.items.some((item) => item.productId === product.id)) {
      wishlist.items.push({
        productId: product.id,
        name: product.name,
        image: product.images[0] || "",
        price: product.price,
        addedAt: new Date().toISOString(),
      });
    }

    const savedWishlist = WishlistRepository.save(wishlist);
    res.status(200).json({ message: "Wishlist updated.", wishlist: savedWishlist });
  }

  static removeItem(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    const wishlist = WishlistRepository.getByUserId(userId);
    wishlist.items = wishlist.items.filter((item) => item.productId !== req.params.productId);
    const savedWishlist = WishlistRepository.save(wishlist);
    res.status(200).json({ message: "Wishlist item removed.", wishlist: savedWishlist });
  }
}
