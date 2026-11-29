// Admin routes are used to manage products and orders.

const express = require("express");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Order = require("../models/Order");
const User = require("../models/User");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

// Every admin route first checks login, then checks admin role.
router.use(protect);
router.use(adminOnly);

// GET /api/admin/dashboard
// Show simple admin numbers.
router.get("/dashboard", async (request, response) => {
  const totalProducts = await Product.countDocuments();
  const totalOrders = await Order.countDocuments();
  const totalUsers = await User.countDocuments();
  const orders = await Order.find();
  const totalSales = orders.reduce((sum, order) => sum + order.totalAmount, 0);

  response.json({ totalProducts, totalOrders, totalUsers, totalSales });
});

// POST /api/admin/products
// Add a new product.
router.post("/products", async (request, response) => {
  const product = await Product.create(request.body);
  response.status(201).json({ message: "Product added", product });
});

// PUT /api/admin/products/:id
// Edit a product.
router.put("/products/:id", async (request, response) => {
  const product = await Product.findByIdAndUpdate(request.params.id, request.body, { new: true });
  response.json({ message: "Product updated", product });
});

// DELETE /api/admin/products/:id
// Delete a product.
router.delete("/products/:id", async (request, response) => {
  await Product.findByIdAndDelete(request.params.id);
  response.json({ message: "Product deleted" });
});

// POST /api/admin/categories
// Add a new category.
router.post("/categories", async (request, response) => {
  const category = await Category.create(request.body);
  response.status(201).json({ message: "Category added", category });
});

// GET /api/admin/orders
// View all orders.
router.get("/orders", async (request, response) => {
  const orders = await Order.find().populate("user", "name email").sort({ createdAt: -1 });
  response.json(orders);
});

// PUT /api/admin/orders/:id
// Update order status.
router.put("/orders/:id", async (request, response) => {
  const order = await Order.findByIdAndUpdate(
    request.params.id,
    { status: request.body.status },
    { new: true }
  );
  response.json({ message: "Order status updated", order });
});

module.exports = router;
