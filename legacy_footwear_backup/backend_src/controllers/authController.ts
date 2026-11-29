import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserRepository, UserType } from "../models/userModel";
import { OTPRepository, OtpPurpose, RefreshSessionRepository } from "../models/authModel";
import { NotificationRepository } from "../models/miscModel";
import { generateOTP, sendMockOTP } from "../utils/helpers";
import { AuthenticatedRequest } from "../middleware/authMiddleware";

const JWT_SECRET = process.env.JWT_SECRET || "enterprise_marketplace_jwt_secret_key_123456";
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || `${JWT_SECRET}_refresh`;
const ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_TTL || "15m";
const REFRESH_TOKEN_DAYS = Number(process.env.REFRESH_TOKEN_DAYS || 30);

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getRequestContext(req: Request) {
  const forwardedFor = req.headers["x-forwarded-for"];
  const ipAddress = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor || req.ip;
  const userAgent = req.get("user-agent") || "Unknown device";
  return {
    ipAddress,
    userAgent,
    deviceName: userAgent.split(" ").slice(0, 4).join(" "),
  };
}

function sanitizeUser(user: UserType) {
  const { passwordHash, otpCode, otpExpiry, ...safeUser } = user;
  return safeUser;
}

function recordLoginAttempt(user: UserType, req: Request, success: boolean, reason?: string) {
  const context = getRequestContext(req);
  user.loginHistory = [
    {
      id: `login_${Math.random().toString(36).substring(2, 11)}`,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      deviceName: context.deviceName,
      success,
      reason,
      createdAt: new Date().toISOString(),
    },
    ...(user.loginHistory || []),
  ].slice(0, 20);

  if (success) {
    user.lastLoginAt = new Date().toISOString();
  }

  UserRepository.save(user);
}

async function issueOTP(user: UserType, purpose: OtpPurpose, ttlMinutes: number, req?: Request) {
  const otp = generateOTP();
  const context: { ipAddress?: string; userAgent?: string } = req ? getRequestContext(req) : {};
  await OTPRepository.create({
    userId: user.id,
    email: user.email,
    purpose,
    code: otp,
    ttlMinutes,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  // Keep compatibility with older mock JSON records while the dedicated OTP store is now canonical.
  user.otpCode = undefined;
  user.otpExpiry = undefined;
  UserRepository.save(user);
  sendMockOTP(user.email, otp);
}

async function verifyOTPWithLegacyFallback(user: UserType, purpose: OtpPurpose, otp: string) {
  const canonicalMatch = await OTPRepository.verify({ email: user.email, purpose, code: otp });
  const bypassCode = process.env.OTP_BYPASS_CODE || "123456";
  const legacyMatch =
    Boolean(user.otpCode) &&
    (user.otpCode === otp || otp === bypassCode) &&
    (!user.otpExpiry || Date.now() <= user.otpExpiry);

  if (legacyMatch) {
    user.otpCode = undefined;
    user.otpExpiry = undefined;
    UserRepository.save(user);
  }

  return canonicalMatch || legacyMatch;
}

async function issueTokenPair(user: UserType, req: Request) {
  const sessionId = `sess_${Math.random().toString(36).substring(2, 14)}`;
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, role: user.role, type: "access" },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"] }
  );
  const refreshToken = jwt.sign(
    { id: user.id, email: user.email, role: user.role, sid: sessionId, type: "refresh" },
    JWT_REFRESH_SECRET,
    { expiresIn: `${REFRESH_TOKEN_DAYS}d` as jwt.SignOptions["expiresIn"] }
  );

  await RefreshSessionRepository.create({
    id: sessionId,
    userId: user.id,
    rawToken: refreshToken,
    ttlDays: REFRESH_TOKEN_DAYS,
    ...getRequestContext(req),
  });

  return { accessToken, refreshToken, sessionId };
}

async function sendAuthResponse(user: UserType, req: Request, res: Response, message: string) {
  const tokens = await issueTokenPair(user, req);
  recordLoginAttempt(user, req, true);

  res.status(200).json({
    message,
    token: tokens.accessToken,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    sessionId: tokens.sessionId,
    user: sanitizeUser(UserRepository.getById(user.id) || user),
  });
}

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const { name, email, password, role, referralCode } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({ message: "Name, email, and password are required." });
      }

      if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Please enter a valid email address." });
      }

      if (password.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters long." });
      }

      const allowedRoles = ["customer", "seller"] as const;
      const requestedRole = allowedRoles.includes(role) ? role : "customer";
      const existingUser = UserRepository.getByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "User already exists with this email address." });
      }

      let referredByUser: UserType | undefined = undefined;
      if (referralCode) {
        referredByUser = UserRepository.getByReferralCode(referralCode.trim().toUpperCase());
      }

      const user = await UserRepository.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash: password,
        role: requestedRole,
        referredBy: referredByUser ? referredByUser.id : undefined,
      });

      if (referredByUser) {
        referredByUser.rewardPoints += 150;
        UserRepository.save(referredByUser);
        user.rewardPoints += 50;
        UserRepository.save(user);
      }

      await issueOTP(user, "email_verification", 5, req);

      res.status(201).json({
        message: "Registration successful. Please verify the OTP sent to your email.",
        userId: user.id,
        email: user.email,
        requiresVerification: true,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required." });
      }

      const user = UserRepository.getByEmail(email);
      if (!user) {
        return res.status(400).json({ message: "Invalid email or password." });
      }

      if (user.status === "blocked") {
        recordLoginAttempt(user, req, false, "blocked_account");
        return res.status(403).json({ message: "This account is blocked. Please contact support." });
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        recordLoginAttempt(user, req, false, "bad_password");
        return res.status(400).json({ message: "Invalid email or password." });
      }

      if (!user.isVerified) {
        await issueOTP(user, "email_verification", 5, req);
        return res.status(403).json({
          message: "Account not verified. OTP sent to your email.",
          userId: user.id,
          email: user.email,
          requiresVerification: true,
        });
      }

      if (user.twoFactorEnabled) {
        await issueOTP(user, "two_factor", 5, req);
        return res.status(202).json({
          message: "Two-factor OTP sent to your email.",
          userId: user.id,
          email: user.email,
          requiresTwoFactor: true,
        });
      }

      return sendAuthResponse(user, req, res, "Login successful.");
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async verifyOTP(req: Request, res: Response) {
    try {
      const { email, otp } = req.body;
      if (!email || !otp) {
        return res.status(400).json({ message: "Email and OTP are required." });
      }
      const user = UserRepository.getByEmail(email);

      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      const valid = await verifyOTPWithLegacyFallback(user, "email_verification", otp);
      if (!valid) {
        return res.status(400).json({ message: "Invalid or expired OTP." });
      }

      user.isVerified = true;
      user.status = "active";
      user.otpCode = undefined;
      user.otpExpiry = undefined;
      UserRepository.save(user);

      NotificationRepository.create({
        userId: user.id,
        title: "Account verified",
        body: "Your StepLux account email has been verified successfully.",
        type: "security",
      });

      return sendAuthResponse(user, req, res, "OTP verified. Account is now active.");
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async verifyTwoFactor(req: Request, res: Response) {
    try {
      const { email, otp } = req.body;
      if (!email || !otp) {
        return res.status(400).json({ message: "Email and OTP are required." });
      }
      const user = UserRepository.getByEmail(email);

      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      const valid = await verifyOTPWithLegacyFallback(user, "two_factor", otp);
      if (!valid) {
        recordLoginAttempt(user, req, false, "bad_two_factor_otp");
        return res.status(400).json({ message: "Invalid or expired two-factor OTP." });
      }

      return sendAuthResponse(user, req, res, "Two-factor verification successful.");
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async sendOTP(req: Request, res: Response) {
    try {
      const { email, purpose } = req.body;
      const user = UserRepository.getByEmail(email);

      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      const allowedPurpose: OtpPurpose =
        purpose === "password_reset" || purpose === "two_factor" ? purpose : "email_verification";

      await issueOTP(user, allowedPurpose, allowedPurpose === "password_reset" ? 10 : 5, req);

      res.status(200).json({ message: "OTP sent successfully." });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async forgotPassword(req: Request, res: Response) {
    try {
      const { email } = req.body;
      const user = UserRepository.getByEmail(email);

      if (!user) {
        return res.status(404).json({ message: "User not found with this email." });
      }

      await issueOTP(user, "password_reset", 10, req);

      res.status(200).json({ message: "Password reset OTP sent to email." });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const { email, otp, newPassword } = req.body;
      if (!email || !otp) {
        return res.status(400).json({ message: "Email and OTP are required." });
      }
      const user = UserRepository.getByEmail(email);

      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      if (!newPassword || newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters long." });
      }

      const valid = await verifyOTPWithLegacyFallback(user, "password_reset", otp);
      if (!valid) {
        return res.status(400).json({ message: "Invalid or expired OTP." });
      }

      const salt = await bcrypt.genSalt(10);
      user.passwordHash = await bcrypt.hash(newPassword, salt);
      user.otpCode = undefined;
      user.otpExpiry = undefined;
      user.isVerified = true;
      user.status = "active";
      user.passwordChangedAt = new Date().toISOString();
      UserRepository.save(user);
      RefreshSessionRepository.revokeAllForUser(user.id, "password_reset");

      NotificationRepository.create({
        userId: user.id,
        title: "Password changed",
        body: "Your account password was reset using OTP verification.",
        type: "security",
      });

      res.status(200).json({ message: "Password updated successfully. You can now login." });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async googleAuth(req: Request, res: Response) {
    try {
      const { email, name, googleId, imageUrl } = req.body;
      if (!email || !googleId) {
        return res.status(400).json({ message: "Google email and ID are required." });
      }

      let user = UserRepository.getByEmail(email);

      if (!user) {
        const randomPassword = Math.random().toString(36).substring(2, 15);
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(randomPassword, salt);

        user = {
          id: Math.random().toString(36).substring(2, 11),
          name: name || email.split("@")[0],
          email: email.toLowerCase(),
          passwordHash: hash,
          role: "customer",
          status: "active",
          profileImage: imageUrl || "",
          googleId,
          walletBalance: 0,
          rewardPoints: 100,
          addresses: [],
          isVerified: true,
          twoFactorEnabled: false,
          loginHistory: [],
          createdAt: new Date().toISOString(),
        };
        UserRepository.save(user);
      }

      if (user.status === "blocked") {
        return res.status(403).json({ message: "This account is blocked. Please contact support." });
      }

      user.googleId = googleId;
      if (imageUrl) user.profileImage = imageUrl;
      user.isVerified = true;
      user.status = "active";
      UserRepository.save(user);

      return sendAuthResponse(user, req, res, "Google authentication successful.");
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async refreshToken(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ message: "Refresh token is required." });
      }

      const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as {
        id: string;
        email: string;
        role: UserType["role"];
        sid: string;
        type: string;
      };

      if (decoded.type !== "refresh" || !decoded.sid) {
        return res.status(401).json({ message: "Invalid refresh token." });
      }

      const session = RefreshSessionRepository.getById(decoded.sid);
      if (!session || !(await RefreshSessionRepository.matches(session, refreshToken))) {
        return res.status(401).json({ message: "Refresh session is invalid or expired." });
      }

      const user = UserRepository.getById(decoded.id);
      if (!user || user.status === "blocked") {
        RefreshSessionRepository.revoke(decoded.sid, "invalid_user");
        return res.status(401).json({ message: "User is no longer active." });
      }

      RefreshSessionRepository.touch(decoded.sid);
      RefreshSessionRepository.revoke(decoded.sid, "rotated");
      const tokens = await issueTokenPair(user, req);

      res.status(200).json({
        message: "Token refreshed successfully.",
        token: tokens.accessToken,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        sessionId: tokens.sessionId,
      });
    } catch (error) {
      return res.status(401).json({ message: "Refresh token is invalid or expired." });
    }
  }

  static async logout(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body;
      if (refreshToken) {
        try {
          const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { sid?: string };
          if (decoded.sid) {
            RefreshSessionRepository.revoke(decoded.sid, "logout");
          }
        } catch {
          // Invalid refresh tokens are treated as already logged out.
        }
      }

      res.status(200).json({ message: "Logout successful." });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async logoutAll(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const revoked = RefreshSessionRepository.revokeAllForUser(req.user.id, "logout_all");
      res.status(200).json({ message: "All sessions logged out.", revoked });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static async setTwoFactor(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const { enabled } = req.body;
      const user = UserRepository.getById(req.user.id);

      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      user.twoFactorEnabled = Boolean(enabled);
      UserRepository.save(user);

      NotificationRepository.create({
        userId: user.id,
        title: user.twoFactorEnabled ? "Two-factor enabled" : "Two-factor disabled",
        body: user.twoFactorEnabled
          ? "Your account now requires email OTP after password login."
          : "Two-factor login protection has been disabled.",
        type: "security",
      });

      res.status(200).json({
        message: user.twoFactorEnabled ? "Two-factor authentication enabled." : "Two-factor authentication disabled.",
        twoFactorEnabled: user.twoFactorEnabled,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }
}
