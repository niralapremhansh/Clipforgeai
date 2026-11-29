import type { NextFunction, Request, Response } from "express";
import { sendError } from "../shared/errors/errorResponse";

type RateLimitOptions = {
  keyPrefix: string;
  max: number;
  windowMs: number;
  message: string;
  code: string;
  getKey?: (req: Request) => string | undefined;
};

type RateLimitEntry = {
  count: number;
  firstAt: number;
};

const store = new Map<string, RateLimitEntry>();

function defaultKey(req: Request): string {
  const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase().trim() : "anonymous";
  return `${req.ip || req.socket.remoteAddress || "unknown"}:${email}`;
}

export function createRateLimiter(options: RateLimitOptions) {
  return (req: Request, res: Response, next: NextFunction) => {
    const rawKey = options.getKey?.(req) || defaultKey(req);
    const key = `${options.keyPrefix}:${rawKey}`;
    const now = Date.now();
    const current = store.get(key);

    if (!current || now - current.firstAt > options.windowMs) {
      store.set(key, { count: 1, firstAt: now });
      return next();
    }

    if (current.count >= options.max) {
      return sendError(res, 429, options.message, options.code, {
        retryAfterMs: Math.max(0, options.windowMs - (now - current.firstAt)),
      });
    }

    current.count += 1;
    store.set(key, current);
    return next();
  };
}

export const authRateLimiter = createRateLimiter({
  keyPrefix: "auth",
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 10),
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  code: "AUTH_RATE_LIMITED",
  message: "Too many authentication attempts. Try again later.",
});

export const otpRateLimiter = createRateLimiter({
  keyPrefix: "otp",
  max: Number(process.env.OTP_RATE_LIMIT_MAX || 5),
  windowMs: Number(process.env.OTP_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  code: "OTP_RATE_LIMITED",
  message: "Too many OTP attempts. Try again later.",
});
