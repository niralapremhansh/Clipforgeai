// This middleware checks if the user has a valid JWT token.

const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function protect(request, response, next) {
  try {
    // The frontend sends the token inside the Authorization header.
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return response.status(401).json({ message: "Please login first" });
    }

    // Remove the word Bearer and keep only the token.
    const token = authHeader.split(" ")[1];

    // Check if the token was made by our server.
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Find the logged in user and attach it to the request.
    request.user = await User.findById(decoded.userId).select("-password");

    next();
  } catch (error) {
    response.status(401).json({ message: "Invalid or expired token" });
  }
}

function adminOnly(request, response, next) {
  // Only users with role admin can enter admin routes.
  if (request.user && request.user.role === "admin") {
    return next();
  }

  response.status(403).json({ message: "Admin access only" });
}

module.exports = { protect, adminOnly };
