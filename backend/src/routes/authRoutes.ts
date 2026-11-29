import { Router } from "express";
import { AuthController } from "../controllers/authController";
import { authMiddleware } from "../middleware/authMiddleware";
import { authRateLimiter, otpRateLimiter } from "../middleware/rateLimitMiddleware";

const router = Router();

router.post("/register", authRateLimiter, AuthController.register);
router.post("/login", authRateLimiter, AuthController.login);
router.post("/verify-otp", otpRateLimiter, AuthController.verifyOTP);
router.post("/send-otp", otpRateLimiter, AuthController.sendOTP);
router.post("/resend-otp", otpRateLimiter, AuthController.sendOTP);
router.post("/forgot-password", otpRateLimiter, AuthController.forgotPassword);
router.post("/reset-password", otpRateLimiter, AuthController.resetPassword);
router.post("/google", AuthController.googleAuth);
router.post("/verify-2fa", otpRateLimiter, AuthController.verifyTwoFactor);
router.post("/refresh", AuthController.refreshToken);
router.post("/logout", AuthController.logout);
router.post("/logout-all", authMiddleware, AuthController.logoutAll);
router.patch("/2fa", authMiddleware, AuthController.setTwoFactor);

export default router;
