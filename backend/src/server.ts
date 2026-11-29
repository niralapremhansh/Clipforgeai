import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { DatabaseManager } from "./config/db";
import { assertRequiredEnv, env } from "./config/env";
import authRoutes from "./routes/authRoutes";
import productRoutes from "./routes/productRoutes";
import orderRoutes from "./routes/orderRoutes";
import sellerRoutes from "./routes/sellerRoutes";
import adminRoutes from "./routes/adminRoutes";
import userRoutes from "./routes/userRoutes";
import cartRoutes from "./routes/cartRoutes";
import wishlistRoutes from "./routes/wishlistRoutes";
import { errorEnvelopeMiddleware } from "./shared/errors/errorResponse";

import { UserRepository } from "./models/userModel";
import { SellerRepository } from "./models/sellerModel";
import { ProductRepository } from "./models/productModel";
import { CouponRepository } from "./models/miscModel";
import bcrypt from "bcryptjs";

// Load environmental parameters
dotenv.config();
assertRequiredEnv();

export const app = express();

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(
  cors({
    origin: env.corsOrigin === "*" ? true : env.corsOrigin.split(",").map((origin) => origin.trim()),
    credentials: true,
  })
);
app.use(express.json());
app.use(errorEnvelopeMiddleware);

// Bind routing modules
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/user", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/seller", sellerRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api", (req, res) => {
  res.status(200).json({
    message: "StepLux Enterprise Marketplace API",
    modules: ["auth", "users", "products", "cart", "wishlist", "orders", "seller", "admin"],
    health: "/api/health",
    auth: {
      register: "POST /api/auth/register",
      login: "POST /api/auth/login",
      verifyOtp: "POST /api/auth/verify-otp",
      refresh: "POST /api/auth/refresh",
      logout: "POST /api/auth/logout",
    },
  });
});

// System Health API check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "Healthy",
    uptime: process.uptime(),
    dbMongo: DatabaseManager.isMongoConnected() ? "Connected" : "Mock Mode",
    dbPostgres: DatabaseManager.isPgConnected() ? "Connected" : "Mock Mode",
    dbRedis: DatabaseManager.isRedisConnected() ? "Connected" : "Mock Mode",
  });
});

app.use((req, res) => {
  res.status(404).json({ message: "API route not found." });
});

// Auto-seed mock database if empty
async function autoSeed() {
  try {
    const users = UserRepository.getAll();
    if (users.length === 0) {
      console.log("🌱 Database is empty. Seeding initial marketplace entities...");
      
      const adminPass = await bcrypt.hash("admin123", 10);
      const sellerPass = await bcrypt.hash("seller123", 10);
      const userPass = await bcrypt.hash("user123", 10);

      // Seed Users
      const uAdmin = UserRepository.save({
        id: "admin_1",
        name: "Supreme Administrator",
        email: "admin@marketplace.com",
        passwordHash: adminPass,
        role: "super_admin",
        status: "active",
        walletBalance: 10000,
        rewardPoints: 500,
        addresses: [],
        isVerified: true,
        twoFactorEnabled: false,
        loginHistory: [],
        createdAt: new Date().toISOString(),
      });

      const uSeller = UserRepository.save({
        id: "seller_user_1",
        name: "Nike Authorized Seller",
        email: "nike.store@nike.com",
        passwordHash: sellerPass,
        role: "seller",
        status: "active",
        walletBalance: 0,
        rewardPoints: 200,
        addresses: [],
        isVerified: true,
        twoFactorEnabled: false,
        loginHistory: [],
        createdAt: new Date().toISOString(),
      });

      const uCustomer = UserRepository.save({
        id: "customer_1",
        name: "Jane Doe",
        email: "jane@gmail.com",
        passwordHash: userPass,
        role: "customer",
        status: "active",
        walletBalance: 2500,
        rewardPoints: 120,
        addresses: [
          {
            id: "addr_1",
            name: "Jane Doe",
            phone: "+919876543210",
            street: "123 Galleria Towers, Sector 43",
            city: "Gurugram",
            state: "Haryana",
            postalCode: "122002",
            country: "India",
            isDefault: true,
          }
        ],
        isVerified: true,
        twoFactorEnabled: false,
        loginHistory: [],
        createdAt: new Date().toISOString(),
      });

      // Seed Seller Profile
      const sProfile = SellerRepository.save({
        id: "sel_nike",
        userId: "seller_user_1",
        companyName: "Nike Retail India Pvt Ltd",
        storeName: "Nike India Store",
        storeDescription: "Official retail store for Nike sneakers, sports runners, and apparel.",
        gstin: "07AAAAA1111A1Z1",
        businessAddress: "404 DLF Phase 3, Cybercity, Gurugram, HR, 122002",
        bankAccount: {
          accountNumber: "91827364519",
          ifsc: "HDFC0000123",
          holderName: "Nike Retail India Pvt Ltd",
        },
        isVerified: true,
        status: "approved",
        commissionRate: 0.12,
        rating: 4.8,
        totalSales: 184000,
        totalEarnings: 161920,
        pendingPayout: 12500,
        createdAt: new Date().toISOString(),
      });

      // Seed Products
      ProductRepository.save({
        id: "prod_nike_air",
        sellerId: "sel_nike",
        storeName: "Nike India Store",
        name: "Nike Air Max 270",
        brand: "Nike",
        category: "Sports",
        subcategory: "Running",
        description: "Featuring Nike's first lifestyle Air unit, the Nike Air Max 270 delivers style, comfort, and attitude. The design draws inspiration from Air Max icons, showcasing Nike's greatest innovation with its large window and fresh array of colors.",
        price: 11999,
        oldPrice: 13999,
        images: [
          "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
          "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=900&q=80"
        ],
        colors: ["Crimson Red", "Jet Black", "Volt Green"],
        sizes: [7, 8, 9, 10, 11],
        variants: [
          { id: "v1", size: "8", color: "Crimson Red", stock: 15 },
          { id: "v2", size: "9", color: "Crimson Red", stock: 20 },
          { id: "v3", size: "10", color: "Jet Black", stock: 10 },
        ],
        stock: 45,
        rating: 4.8,
        reviewsCount: 2,
        reviews: [
          {
            id: "rev_1",
            userId: "customer_1",
            userName: "Jane Doe",
            rating: 5,
            comment: "Outstanding comfort and styling. Feels like walking on clouds! Highly recommend.",
            sentiment: "positive",
            createdAt: new Date().toISOString(),
          },
          {
            id: "rev_2",
            userId: "user_test_2",
            userName: "karan_singh",
            rating: 4.5,
            comment: "Perfect running shoe, just slightly narrow on the sides.",
            sentiment: "positive",
            createdAt: new Date().toISOString(),
          }
        ],
        qna: [
          {
            id: "q_1",
            question: "Is this water-resistant for outdoor runs?",
            askedBy: "runner_john",
            answer: "It has a mesh upper, so it is breathable but not fully waterproof. Great for light drizzle though!",
            answeredBy: "Seller (Verified)",
            createdAt: new Date().toISOString(),
          }
        ],
        isFeatured: true,
        isSponsored: false,
        isFlashSale: false,
        status: "approved",
        createdAt: new Date().toISOString(),
      });

      ProductRepository.save({
        id: "prod_nike_court",
        sellerId: "sel_nike",
        storeName: "Nike India Store",
        name: "Nike Court Vision Low",
        brand: "Nike",
        category: "Casual",
        subcategory: "Sneakers",
        description: "So you're in love with the classic look of '80s basketball, but you've got a thing for the fast-paced culture of today's game. Meet the Nike Court Vision Low. Its crisp, textured upper is inspired by the hook-shot look of old-school b-ball.",
        price: 5699,
        oldPrice: 6999,
        images: [
          "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=900&q=80",
          "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=900&q=80"
        ],
        colors: ["White/Black", "Pure White"],
        sizes: [6, 7, 8, 9, 10],
        variants: [
          { id: "v4", size: "8", color: "White/Black", stock: 12 },
          { id: "v5", size: "9", color: "Pure White", stock: 8 },
        ],
        stock: 20,
        rating: 4.4,
        reviewsCount: 1,
        reviews: [
          {
            id: "rev_3",
            userId: "customer_1",
            userName: "Jane Doe",
            rating: 4.0,
            comment: "Great daily sneaker. Matches everything. Fits true to size.",
            sentiment: "positive",
            createdAt: new Date().toISOString(),
          }
        ],
        qna: [],
        isFeatured: true,
        isSponsored: true,
        isFlashSale: true,
        status: "approved",
        createdAt: new Date().toISOString(),
      });

      // Global Coupon Code
      CouponRepository.save({
        id: "WELCOME10",
        code: "WELCOME10",
        discountPercent: 10,
        minPurchaseAmount: 1000,
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        isActive: true,
      });

      console.log("🌱 Auto-seed complete. Marketplace is ready.");
    }
  } catch (err: any) {
    console.error("Auto-seed error:", err.message);
  }
}

// Start Server
// Always prefer PORT env so local dev can avoid port conflicts.
const port = env.port;


export async function startServer() {
  await DatabaseManager.connectMongo();
  await DatabaseManager.connectPostgres();
  await DatabaseManager.connectRedis();

  await autoSeed();

  return app.listen(port, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 ENTERPRISE MARKETPLACE SERVER RUNNING ON PORT ${port}`);
    console.log(`🔗 API Base URL: http://localhost:${port}/api`);
    console.log(`======================================================\n`);
  });
}

if (require.main === module) {
  startServer();
}
