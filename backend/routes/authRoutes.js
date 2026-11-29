// Auth routes connect API URLs to auth controller functions.

const express = require("express");
const {
  registerUser,
  loginUser,
  logoutUser,
  forgotPassword,
  resetPassword,
  verifySignupOtp,
  resendSignupOtp,
  verifyForgotOtp,
  resendForgotOtp
} = require("../controllers/authController");

const { rateLimitOtp } = require("../middleware/rateLimitMiddleware");


const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/logout", logoutUser);
router.post("/forgot-password", forgotPassword);

// Signup OTP verify/resend
router.post(
  "/signup/otp/verify",
  (req, res, next) => {
    // pass-through; rate limit for verify is optional, but keep verify protected by body validation in controller
    next();
  },
  verifySignupOtp
);
router.post(
  "/signup/otp/resend",
  rateLimitOtp({
    getKey: (req) => `${req.ip}::${req.body?.email || "unknown"}`
  }),
  resendSignupOtp
);

// Forgot-password OTP verify/resend
router.post(
  "/forgot-password/otp/verify",
  verifyForgotOtp
);
router.post(
  "/forgot-password/otp/resend",
  rateLimitOtp({
    getKey: (req) => `${req.ip}::${req.body?.email || "unknown"}`
  }),
  resendForgotOtp
);

// Reset password (OTP must be verified first)
router.post("/reset-password", resetPassword);


module.exports = router;
