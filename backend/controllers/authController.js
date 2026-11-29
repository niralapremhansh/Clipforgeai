// Auth controller contains register, login, logout, and password reset logic.

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const { generateOtp, hashOtp, verifyOtp } = require("../utils/otpUtils");
const { sendOtpEmail } = require("../utils/emailUtils");
const {
  isNonEmptyString,
  isValidEmail,
  isValidPhone,
  isValidOtpString,
  isStrongEnoughPassword
} = require("../utils/validationUtils");

function makeToken(userId) {
  // Create JWT token for logged in user.
  // Include role so frontend can quickly switch UI.
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function sendUserResponse(response, message, user) {
  // Send same login response after signup and login.
  const token = makeToken(user._id);

  response.json({
    message,
    token,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone
    }
  });
}

function getOtpExpiry5Minutes() {
  return new Date(Date.now() + 5 * 60 * 1000);
}

async function registerUser(request, response) {
  try {
    const { fullName, email, phone, password, confirmPassword } = request.body;

    // Basic input validation (backend)
    if (!isNonEmptyString(fullName) || !isValidEmail(email) || !isValidPhone(phone) || !isNonEmptyString(password) || !isNonEmptyString(confirmPassword)) {
      return response.status(400).json({ message: "Invalid input. Please check all fields." });
    }

    if (password !== confirmPassword) {
      return response.status(400).json({ message: "Passwords do not match" });
    }

    if (!isStrongEnoughPassword(password)) {
      return response.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return response.status(400).json({ message: "Email already exists" });
    }

    // Create OTP for signup verification first.
    const plainOtp = generateOtp();
    const otpHash = hashOtp(plainOtp);
    const expiresAt = getOtpExpiry5Minutes();

    // Store signup password hash + OTP data in a NOT-YET-VERIFIED account.
    // For simplicity (beginner-friendly), we store user now but keep OTP required.
    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password: hashedPassword,
      signupOtpHash: otpHash,
      signupOtpExpiresAt: expiresAt,
      signupOtpAttempts: 0
    });

    // Send OTP via email
    await sendOtpEmail({ toEmail: email.trim().toLowerCase(), otp: plainOtp, purpose: "signup" });

    return response.json({
      message: "OTP sent. Verify OTP to complete registration."
    });
  } catch (error) {
    return response.status(500).json({ message: "Registration failed" });
  }
}

async function verifySignupOtp(request, response) {
  try {
    const { email, otp } = request.body;

    if (!isValidEmail(email) || !isValidOtpString(otp)) {
      return response.status(400).json({ message: "Valid email and 6-digit OTP are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return response.status(400).json({ message: "No registration request found for this email" });
    }

    const check = await verifyOtp({
      otp,
      otpHash: user.signupOtpHash,
      expiresAt: user.signupOtpExpiresAt,
      attemptsMade: user.signupOtpAttempts,
      maxAttempts: 5
    });

    if (!check.ok) {
      // Update attempt counter for invalid OTP
      if (check.reason === "OTP_INVALID") {
        user.signupOtpAttempts = Number(user.signupOtpAttempts) + 1;
        await user.save();
      }

      if (check.reason === "OTP_EXPIRED") {
        return response.status(400).json({ message: "OTP expired. Please resend OTP." });
      }

      if (check.reason === "TOO_MANY_ATTEMPTS") {
        return response.status(400).json({ message: "Too many attempts. Please resend OTP." });
      }

      return response.status(400).json({ message: "Invalid OTP." });
    }

    // OTP is correct: finalize registration
    user.signupOtpHash = null;
    user.signupOtpExpiresAt = null;
    user.signupOtpAttempts = 0;
    user.signupOtpUsedAt = new Date();
    await user.save();

    return sendUserResponse(response, "Registration successful", user);
  } catch (error) {
    return response.status(500).json({ message: "OTP verification failed" });
  }
}

async function resendSignupOtp(request, response) {
  try {
    const { email } = request.body;

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: "Valid email is required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return response.status(400).json({ message: "No registration request found for this email" });
    }

    // Generate new OTP
    const plainOtp = generateOtp();
    user.signupOtpHash = hashOtp(plainOtp);
    user.signupOtpExpiresAt = getOtpExpiry5Minutes();
    user.signupOtpAttempts = 0;
    await user.save();

    await sendOtpEmail({ toEmail: user.email, otp: plainOtp, purpose: "signup" });

    return response.json({ message: "New OTP sent." });
  } catch (error) {
    return response.status(500).json({ message: "Resend OTP failed" });
  }
}


async function loginUser(request, response) {
  try {
    const { email, password } = request.body;

    if (!email || !password) {
      return response.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return response.status(400).json({ message: "Wrong email or password" });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return response.status(400).json({ message: "Wrong email or password" });
    }

    sendUserResponse(response, "Login successful", user);
  } catch (error) {
    response.status(500).json({ message: "Login failed" });
  }
}

function logoutUser(request, response) {
  // JWT logout is done by removing token from browser storage.
  response.json({ message: "Logout successful. Please remove token from browser." });
}

async function forgotPassword(request, response) {
  try {
    const { email } = request.body;

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: "Valid email is required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });

    // Do not reveal whether the account exists.
    if (!user) {
      return response.json({ message: "OTP sent if account exists" });
    }

    const plainOtp = generateOtp();
    user.forgotOtpHash = hashOtp(plainOtp);
    user.forgotOtpExpiresAt = getOtpExpiry5Minutes();
    user.forgotOtpAttempts = 0;
    await user.save();

    await sendOtpEmail({ toEmail: user.email, otp: plainOtp, purpose: "forgot-password" });

    return response.json({ message: "OTP sent if account exists" });
  } catch (error) {
    return response.status(500).json({ message: "Forgot password failed" });
  }
}

async function verifyForgotOtp(request, response) {
  try {
    const { email, otp } = request.body;

    if (!isValidEmail(email) || !isValidOtpString(otp)) {
      return response.status(400).json({ message: "Valid email and 6-digit OTP are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return response.status(400).json({ message: "OTP verification failed" });
    }

    const check = await verifyOtp({
      otp,
      otpHash: user.forgotOtpHash,
      expiresAt: user.forgotOtpExpiresAt,
      attemptsMade: user.forgotOtpAttempts,
      maxAttempts: 5
    });

    if (!check.ok) {
      if (check.reason === "OTP_INVALID") {
        user.forgotOtpAttempts = Number(user.forgotOtpAttempts) + 1;
        await user.save();
      }

      if (check.reason === "OTP_EXPIRED") {
        return response.status(400).json({ message: "OTP expired. Please resend OTP." });
      }

      if (check.reason === "TOO_MANY_ATTEMPTS") {
        return response.status(400).json({ message: "Too many attempts. Please resend OTP." });
      }

      return response.status(400).json({ message: "Invalid OTP." });
    }

    // OTP verified.
    user.forgotOtpHash = null;
    user.forgotOtpExpiresAt = null;
    user.forgotOtpAttempts = 0;
    user.forgotOtpUsedAt = new Date();
    await user.save();

    return response.json({ message: "OTP verified. Now reset your password." });
  } catch (error) {
    return response.status(500).json({ message: "OTP verification failed" });
  }
}

async function resendForgotOtp(request, response) {
  try {
    const { email } = request.body;

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: "Valid email is required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return response.json({ message: "OTP sent if account exists" });
    }

    const plainOtp = generateOtp();
    user.forgotOtpHash = hashOtp(plainOtp);
    user.forgotOtpExpiresAt = getOtpExpiry5Minutes();
    user.forgotOtpAttempts = 0;
    await user.save();

    await sendOtpEmail({ toEmail: user.email, otp: plainOtp, purpose: "forgot-password" });

    return response.json({ message: "OTP sent if account exists" });
  } catch (error) {
    return response.status(500).json({ message: "Resend OTP failed" });
  }
}

async function resetPassword(request, response) {
  try {
    const { email, otp, newPassword, confirmNewPassword } = request.body;

    if (!isValidEmail(email) || !isValidOtpString(otp)) {
      return response.status(400).json({ message: "Valid email and 6-digit OTP are required" });
    }

    if (!isStrongEnoughPassword(newPassword) || !isStrongEnoughPassword(confirmNewPassword)) {
      return response.status(400).json({ message: "New password must be at least 8 characters" });
    }

    if (newPassword !== confirmNewPassword) {
      return response.status(400).json({ message: "Passwords do not match" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return response.status(400).json({ message: "Reset failed" });
    }

    const check = await verifyOtp({
      otp,
      otpHash: user.forgotOtpHash,
      expiresAt: user.forgotOtpExpiresAt,
      attemptsMade: user.forgotOtpAttempts,
      maxAttempts: 5
    });

    if (!check.ok) {
      return response.status(400).json({ message: "Invalid or expired OTP" });
    }

    // Update password
    user.password = await bcrypt.hash(newPassword, 10);

    // Clear OTP
    user.forgotOtpHash = null;
    user.forgotOtpExpiresAt = null;
    user.forgotOtpAttempts = 0;
    user.forgotOtpUsedAt = new Date();

    await user.save();

    return response.json({ message: "Password updated successfully" });
  } catch (error) {
    return response.status(500).json({ message: "Reset password failed" });
  }
}

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
  forgotPassword,
  verifySignupOtp,
  resendSignupOtp,
  verifyForgotOtp,
  resendForgotOtp,
  resetPassword
};

