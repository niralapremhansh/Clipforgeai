// Product routes show products, product details, filters, and reviews.

const express = require("express");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Review = require("../models/Review");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// GET /api/products
// Show products with search, category filter, sorting, and pagination.
router.get("/", async (request, response) => {
  const page = Number(request.query.page) || 1;
  const limit = Number(request.query.limit) || 8;
  const skip = (page - 1) * limit;

  const filter = {};

  if (request.query.search) {
    filter.name = { $regex: request.query.search, $options: "i" };
  }

  if (request.query.category) {
    const category = await Category.findOne({ name: request.query.category });
    if (category) {
      filter.category = category._id;
    }
  }

  if (request.query.brand) {
    filter.brand = request.query.brand;
  }

  let sort = { createdAt: -1 };
  if (request.query.sort === "price-low") sort = { price: 1 };
  if (request.query.sort === "price-high") sort = { price: -1 };
  if (request.query.sort === "rating") sort = { rating: -1 };

  const products = await Product.find(filter)
    .populate("category")
    .sort(sort)
    .skip(skip)
    .limit(limit);

  const totalProducts = await Product.countDocuments(filter);

  response.json({
    products,
    currentPage: page,
    totalPages: Math.ceil(totalProducts / limit)
  });
});

// GET /api/products/featured
// Show featured products for the home page.
router.get("/featured", async (request, response) => {
  const products = await Product.find({ isFeatured: true }).populate("category").limit(8);
  response.json(products);
});

// GET /api/products/categories
// Show all product categories.
router.get("/categories", async (request, response) => {
  const categories = await Category.find().sort({ name: 1 });
  response.json(categories);
});

// GET /api/products/search-suggestions
// Show simple search suggestions while the user types.
router.get("/search-suggestions", async (request, response) => {
  const text = request.query.text || "";
  const products = await Product.find({ name: { $regex: text, $options: "i" } })
    .select("name")
    .limit(5);
  response.json(products.map((product) => product.name));
});

// GET /api/products/:id
// Show one product with reviews and related products.
router.get("/:id", async (request, response) => {
  const product = await Product.findById(request.params.id).populate("category");

  if (!product) {
    return response.status(404).json({ message: "Product not found" });
  }

  const reviews = await Review.find({ product: product._id }).populate("user", "name");
  const relatedProducts = await Product.find({
    category: product.category._id,
    _id: { $ne: product._id }
  }).limit(4);

  response.json({ product, reviews, relatedProducts });
});

// POST /api/products/:id/reviews
// Add a review to a product.
router.post("/:id/reviews", protect, async (request, response) => {
  const { rating, comment } = request.body;

  const review = await Review.create({
    user: request.user._id,
    product: request.params.id,
    rating,
    comment
  });

  const reviews = await Review.find({ product: request.params.id });
  const totalRating = reviews.reduce((sum, item) => sum + item.rating, 0);
  const averageRating = totalRating / reviews.length;

  await Product.findByIdAndUpdate(request.params.id, { rating: averageRating.toFixed(1) });

  response.status(201).json({ message: "Review added", review });
});

module.exports = router;
