import { Response } from "express";
import { AuthenticatedRequest } from "../middleware/authMiddleware";
import { CartRepository } from "../models/miscModel";
import { ProductRepository } from "../models/productModel";

function requireUser(req: AuthenticatedRequest, res: Response): string | undefined {
  if (!req.user) {
    res.status(401).json({ message: "Auth required." });
    return undefined;
  }
  return req.user.id;
}

export class CartController {
  static getCart(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    res.status(200).json(CartRepository.getByUserId(userId));
  }

  static addItem(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    const { productId, variantSku } = req.body;
    const qty = Math.max(1, Number(req.body.qty || req.body.quantity || 1));
    if (!productId) {
      return res.status(400).json({ message: "productId is required." });
    }

    const product = ProductRepository.getById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    const cart = CartRepository.getByUserId(userId);
    const existing = cart.items.find((item) => {
      return item.productId === product.id && (item.variantSku || "") === (variantSku || "");
    });

    if (existing) {
      existing.qty += qty;
      existing.priceSnapshot = product.price;
    } else {
      cart.items.push({
        productId: product.id,
        sellerId: product.sellerId,
        variantSku,
        name: product.name,
        image: product.images[0] || "",
        qty,
        priceSnapshot: product.price,
        addedAt: new Date().toISOString(),
      });
    }

    const savedCart = CartRepository.save(cart);
    res.status(200).json({ message: "Cart updated.", cart: savedCart });
  }

  static updateItem(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    const { productId } = req.params;
    const qty = Number(req.body.qty || req.body.quantity);
    if (!Number.isFinite(qty) || qty < 1) {
      return res.status(400).json({ message: "Quantity must be at least 1." });
    }

    const cart = CartRepository.getByUserId(userId);
    const item = cart.items.find((entry) => entry.productId === productId);
    if (!item) {
      return res.status(404).json({ message: "Cart item not found." });
    }

    item.qty = qty;
    const savedCart = CartRepository.save(cart);
    res.status(200).json({ message: "Cart item updated.", cart: savedCart });
  }

  static removeItem(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    const cart = CartRepository.getByUserId(userId);
    cart.items = cart.items.filter((item) => item.productId !== req.params.productId);
    const savedCart = CartRepository.save(cart);
    res.status(200).json({ message: "Cart item removed.", cart: savedCart });
  }

  static clearCart(req: AuthenticatedRequest, res: Response) {
    const userId = requireUser(req, res);
    if (!userId) return;

    res.status(200).json({ message: "Cart cleared.", cart: CartRepository.clear(userId) });
  }
}
