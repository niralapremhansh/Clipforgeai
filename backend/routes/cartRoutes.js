// Cart routes are protected by JWT token.

const express = require("express");
const protectRoute = require("../middleware/authMiddleware");
const { getCart, addToCart, removeFromCart } = require("../controllers/cartController");

const router = express.Router();

router.get("/", protectRoute, getCart);
router.post("/add", protectRoute, addToCart);
router.delete("/remove", protectRoute, removeFromCart);

module.exports = router;
