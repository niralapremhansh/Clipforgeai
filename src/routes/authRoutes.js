// Auth routes handle register, login, logout help, and profile.

const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

function createToken(userId) {
  // JWT remembers the user id for 7 days.
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

// POST /api/auth/register
// Create a new customer account.
router.post("/register", async (request, response) => {
  try {
    const { name, email, password } = request.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return response.status(400).json({ message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword
    });

    response.status(201).json({
      message: "Registration successful",
      token: createToken(user._id),
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    response.status(500).json({ message: "Registration failed" });
  }
});

// POST /api/auth/login
// Login a user with email and password.
router.post("/login", async (request, response) => {
  try {
    const { email, password } = request.body;

    const user = await User.findOne({ email });
    if (!user) {
      return response.status(400).json({ message: "Invalid email or password" });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return response.status(400).json({ message: "Invalid email or password" });
    }

    response.json({
      message: "Login successful",
      token: createToken(user._id),
      user: { id: user._id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    response.status(500).json({ message: "Login failed" });
  }
});

// GET /api/auth/profile
// Get logged in user profile.
router.get("/profile", protect, (request, response) => {
  response.json(request.user);
});

// PUT /api/auth/profile
// Update logged in user profile.
router.put("/profile", protect, async (request, response) => {
  const { name, addresses } = request.body;

  const user = await User.findByIdAndUpdate(
    request.user._id,
    { name, addresses },
    { new: true }
  ).select("-password");

  response.json({ message: "Profile updated", user });
});

module.exports = router;
