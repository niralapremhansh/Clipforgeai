// Wishlist routes help users save and remove favorite products.

const express = require("express");
const Wishlist = require("../models/Wishlist");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// GET /api/wishlist
// Show logged in user's wishlist.
router.get("/", protect, async (request, response) => {
  let wishlist = await Wishlist.findOne({ user: request.user._id }).populate("products");

  if (!wishlist) {
    wishlist = await Wishlist.create({ user: request.user._id, products: [] });
  }

  response.json(wishlist);
});

// POST /api/wishlist/:productId
// Add one product to wishlist.
router.post("/:productId", protect, async (request, response) => {
  let wishlist = await Wishlist.findOne({ user: request.user._id });

  if (!wishlist) {
    wishlist = await Wishlist.create({ user: request.user._id, products: [] });
  }

  if (!wishlist.products.includes(request.params.productId)) {
    wishlist.products.push(request.params.productId);
    await wishlist.save();
  }

  response.json({ message: "Product added to wishlist" });
});

// DELETE /api/wishlist/:productId
// Remove one product from wishlist.
router.delete("/:productId", protect, async (request, response) => {
  const wishlist = await Wishlist.findOne({ user: request.user._id });

  if (!wishlist) {
    return response.json({ message: "Wishlist is already empty" });
  }

  wishlist.products = wishlist.products.filter(
    (productId) => productId.toString() !== request.params.productId
  );

  await wishlist.save();

  response.json({ message: "Product removed from wishlist" });
});

module.exports = router;
