// Order routes handle checkout and order history.

const express = require("express");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// POST /api/orders
// Place a new order from cart items.
router.post("/", protect, async (request, response) => {
  const { items, address, paymentMethod } = request.body;

  let totalAmount = 0;
  const orderItems = [];

  for (const item of items) {
    const product = await Product.findById(item.productId);

    if (!product) {
      return response.status(404).json({ message: "Product not found" });
    }

    totalAmount += product.price * item.quantity;

    orderItems.push({
      product: product._id,
      name: product.name,
      image: product.images[0],
      price: product.price,
      quantity: item.quantity,
      size: item.size,
      color: item.color
    });
  }

  const order = await Order.create({
    user: request.user._id,
    items: orderItems,
    address,
    paymentMethod,
    totalAmount
  });

  response.status(201).json({ message: "Order placed successfully", order });
});

// GET /api/orders/my-orders
// Show orders of the logged in user.
router.get("/my-orders", protect, async (request, response) => {
  const orders = await Order.find({ user: request.user._id }).sort({ createdAt: -1 });
  response.json(orders);
});

module.exports = router;
