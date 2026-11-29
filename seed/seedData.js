// This file adds sample users, categories, and products to MongoDB.

const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const connectDatabase = require("../src/config/database");
const User = require("../src/models/User");
const Category = require("../src/models/Category");
const Product = require("../src/models/Product");
const Order = require("../src/models/Order");
const Wishlist = require("../src/models/Wishlist");
const Review = require("../src/models/Review");
const Coupon = require("../src/models/Coupon");
const Notification = require("../src/models/Notification");

dotenv.config();
connectDatabase();

async function seedData() {
  try {
    // Clear old demo data.
    await User.deleteMany();
    await Category.deleteMany();
    await Product.deleteMany();
    await Order.deleteMany();
    await Wishlist.deleteMany();
    await Review.deleteMany();
    await Coupon.deleteMany();
    await Notification.deleteMany();

    const adminPassword = await bcrypt.hash("admin123", 10);
    const userPassword = await bcrypt.hash("user123", 10);

    await User.create([
      { name: "Admin User", email: "admin@example.com", password: adminPassword, role: "admin" },
      { name: "Student User", email: "user@example.com", password: userPassword, role: "user" }
    ]);

    const categories = await Category.create([
      { name: "Men", description: "Footwear for men" },
      { name: "Women", description: "Footwear for women" },
      { name: "Kids", description: "Footwear for kids" },
      { name: "Sports", description: "Running and training shoes" },
      { name: "Casual", description: "Daily wear shoes" },
      { name: "Formal", description: "Office and party shoes" }
    ]);

    const findCategory = (name) => categories.find((category) => category.name === name)._id;

    await Product.create([
      {
        name: "Metro Classic Loafers",
        brand: "Metro",
        category: findCategory("Formal"),
        description: "Comfortable brown loafers for office and formal events.",
        price: 2499,
        oldPrice: 2999,
        images: ["https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?auto=format&fit=crop&w=900&q=80"],
        colors: ["Brown", "Black"],
        sizes: [7, 8, 9, 10],
        stock: 20,
        rating: 4.5,
        isFeatured: true
      },
      {
        name: "Nike Air Sprint",
        brand: "Nike",
        category: findCategory("Sports"),
        description: "Lightweight sports shoes for running and gym workouts.",
        price: 4999,
        oldPrice: 5999,
        images: ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80"],
        colors: ["Red", "White"],
        sizes: [6, 7, 8, 9, 10],
        stock: 15,
        rating: 4.8,
        isFeatured: true
      },
      {
        name: "Adidas Street Runner",
        brand: "Adidas",
        category: findCategory("Casual"),
        description: "Modern casual sneakers for college and daily travel.",
        price: 3999,
        oldPrice: 4599,
        images: ["https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=900&q=80"],
        colors: ["White", "Blue"],
        sizes: [7, 8, 9, 10, 11],
        stock: 18,
        rating: 4.6,
        isFeatured: true
      },
      {
        name: "Elegant Women's Heels",
        brand: "KHBD",
        category: findCategory("Women"),
        description: "Elegant block heels made for comfort and style.",
        price: 1999,
        oldPrice: 2499,
        images: ["https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=900&q=80"],
        colors: ["Beige", "Black"],
        sizes: [5, 6, 7, 8],
        stock: 12,
        rating: 4.3,
        isFeatured: true
      },
      {
        name: "Kids Comfort Sneakers",
        brand: "KHBD Kids",
        category: findCategory("Kids"),
        description: "Soft and durable sneakers for active kids.",
        price: 1299,
        oldPrice: 1599,
        images: ["https://images.unsplash.com/photo-1514989940723-e8e51635b782?auto=format&fit=crop&w=900&q=80"],
        colors: ["Yellow", "Blue"],
        sizes: [1, 2, 3, 4],
        stock: 25,
        rating: 4.2,
        isFeatured: true
      }
    ]);

    await Coupon.create({ code: "WELCOME10", discountPercent: 10, isActive: true });

    console.log("Sample data added successfully");
    process.exit();
  } catch (error) {
    console.log("Seed failed:", error.message);
    process.exit(1);
  }
}

seedData();
