// This is the main backend file. It starts the Express server.

const path = require("path");
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDatabase = require("./src/config/database");

// Load values from the .env file.
dotenv.config();

// Connect the app to MongoDB.
connectDatabase();

// Create the Express app.
const app = express();

// Allow frontend requests.
app.use(cors());

// Allow Express to read JSON data from request bodies.
app.use(express.json());

// Show the frontend folder as a normal website.
app.use(express.static(path.join(__dirname, "frontend")));

// API route files.
app.use("/api/auth", require("./src/routes/authRoutes"));
app.use("/api/products", require("./src/routes/productRoutes"));
app.use("/api/orders", require("./src/routes/orderRoutes"));
app.use("/api/wishlist", require("./src/routes/wishlistRoutes"));
app.use("/api/admin", require("./src/routes/adminRoutes"));

// Send the home page when someone opens the root URL.
app.get("/", (request, response) => {
  response.sendFile(path.join(__dirname, "frontend", "index.html"));
});

// This route runs when no other route matches.
app.use((request, response) => {
  response.status(404).json({ message: "Route not found" });
});

// Choose the port from .env, or use 5000.
const port = process.env.PORT || 5000;

// Start the server.
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
