// User routes are protected because only logged in users can use them.

const express = require("express");
const protectRoute = require("../middleware/authMiddleware");
const { getProfile, updateProfile, changePassword } = require("../controllers/userController");

const router = express.Router();

router.get("/profile", protectRoute, getProfile);
router.put("/profile", protectRoute, updateProfile);
router.put("/change-password", protectRoute, changePassword);

module.exports = router;
