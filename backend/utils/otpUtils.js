// OTP utilities: generate, hash, verify.
// Beginner-friendly and uses only Node built-ins.

const crypto = require("crypto");

// 6-digit numeric OTP
function generateOtp() {
  // Produce a number between 100000 and 999999
  const otp = crypto.randomInt(100000, 1000000);
  return String(otp);
}

// Hash OTP so we never store plain OTP in MongoDB.
function hashOtp(otp) {
  // Use SHA-256. (Not password hashing, just OTP hashing.)
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

// Verify OTP with expiry and attempt checks.
// Returns an object so controller can decide what response to send.
async function verifyOtp({ otp, otpHash, expiresAt, attemptsMade, maxAttempts = 5 }) {
  if (!otp || typeof otp !== "string") {
    return { ok: false, reason: "OTP_REQUIRED" };
  }

  if (!otpHash || !expiresAt) {
    return { ok: false, reason: "NO_ACTIVE_OTP" };
  }

  // Expired?
  if (new Date() > expiresAt) {
    return { ok: false, reason: "OTP_EXPIRED" };
  }

  // Too many tries?
  if (Number(attemptsMade) >= maxAttempts) {
    return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  }

  const candidateHash = hashOtp(otp);
  if (candidateHash !== otpHash) {
    return { ok: false, reason: "OTP_INVALID" };
  }

  return { ok: true };
}

module.exports = {
  generateOtp,
  hashOtp,
  verifyOtp
};

