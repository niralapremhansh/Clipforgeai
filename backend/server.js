// This file starts the backend server for the footwear website.

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDatabase = require("./config/database");

// Load secret values from .env file.
dotenv.config();

// Connect to MongoDB before using routes.
connectDatabase();

// Create the Express app.
const app = express();

// Allow frontend to call backend APIs.
app.use(cors());

// Allow backend to read JSON request body data.
app.use(express.json());

// Main API routes.
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/user", require("./routes/userRoutes"));
app.use("/api/cart", require("./routes/cartRoutes"));
app.use("/api/wishlist", require("./routes/wishlistRoutes"));

// API root (so calling GET /api doesn't return "API route not found")
app.get("/api", (req, res) => {
  res.status(200).json({
    message: "KHBD Footwear Store API", 
    endpoints: [
      "/api/auth/register",
      "/api/auth/login",
      "/api/auth/forgot-password",
      "/api/products (if implemented)",
      "/api/user/profile",
      "/api/cart",
      "/api/wishlist"
    ]
  });
});

// Simple home API route for testing.
app.get("/", (request, response) => {
  response.json({ message: "Metro style footwear backend is running" });
});

// Handle wrong API paths.
app.use((request, response) => {
  response.status(404).json({ message: "API route not found" });
});

// Start the server.
// Always prefer PORT env so local dev can avoid port conflicts.
const port = Number(process.env.PORT || 5005);
app.listen(port, () => {
  console.log(`Backend running on http://localhost:${port}`);
});

