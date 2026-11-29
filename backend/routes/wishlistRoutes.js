// Wishlist routes are protected by JWT token.

const express = require("express");
const protectRoute = require("../middleware/authMiddleware");
const {
  getWishlist,
  addToWishlist,
  removeFromWishlist
} = require("../controllers/wishlistController");

const router = express.Router();

router.get("/", protectRoute, getWishlist);
router.post("/add", protectRoute, addToWishlist);
router.delete("/remove", protectRoute, removeFromWishlist);

module.exports = router;
