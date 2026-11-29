// Simple rate limiting middleware for OTP endpoints.
// Keyed by (ip + email) to limit OTP requests.

const limits = {
  max: 5, // max requests
  windowMs: 15 * 60 * 1000 // 15 minutes
};

// In-memory store: { key: { count, firstAt } }
const store = new Map();

function rateLimitOtp({ getKey, max = limits.max, windowMs = limits.windowMs }) {
  return (req, res, next) => {
    try {
      const key = getKey(req);
      if (!key) return next();

      const now = Date.now();
      const existing = store.get(key);

      if (!existing) {
        store.set(key, { count: 1, firstAt: now });
        return next();
      }

      // Reset window if time passed
      if (now - existing.firstAt > windowMs) {
        store.set(key, { count: 1, firstAt: now });
        return next();
      }

      if (existing.count >= max) {
        return res.status(429).json({
          message: "Too many OTP requests. Try again later."
        });
      }

      existing.count += 1;
      store.set(key, existing);

      return next();
    } catch (e) {
      // Fail open for beginner-friendly behavior
      return next();
    }
  };
}

module.exports = {
  rateLimitOtp
};

