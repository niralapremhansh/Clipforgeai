// This middleware protects private routes using JWT token.

const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function protectRoute(request, response, next) {
  try {
    // Frontend sends token like: Authorization: Bearer token_here.
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return response.status(401).json({ message: "Please login first" });
    }

    // Split the header and get only the token part.
    const token = authHeader.split(" ")[1];

    // Verify token and read user data from it.
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);

    // Find the user and remove password from result.
    request.user = await User.findById(decodedToken.userId).select("-password");

    // Role-aware access is handled by separate middleware in later phases.
    // Here we only attach the user to the request.


    if (!request.user) {
      return response.status(401).json({ message: "User not found" });
    }

    next();
  } catch (error) {
    response.status(401).json({ message: "Invalid token" });
  }
}

module.exports = protectRoute;
