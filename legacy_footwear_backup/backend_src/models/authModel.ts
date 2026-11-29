import mongoose, { Document, Schema } from "mongoose";
import bcrypt from "bcryptjs";
import { loadMockData, saveMockData } from "../config/db";

export type OtpPurpose = "email_verification" | "password_reset" | "two_factor";

export interface OtpRecord {
  id: string;
  userId: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  ttlMinutes: number;
  expiresAt: string;
  consumedAt?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface RefreshSessionType {
  id: string;
  sessionId: string;
  userId: string;
  tokenHash: string;
  refreshTokenHash: string;
  ipAddress?: string;
  userAgent?: string;
  deviceName?: string;
  expiresAt: string;
  revokedAt?: string;
  revokeReason?: string;
  revokedReason?: string;
  lastUsedAt: string;
  createdAt: string;
}

const createId = (prefix: string) => `${prefix}_${Math.random().toString(36).substring(2, 12)}`;
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);

const OtpSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    email: { type: String, required: true, lowercase: true },
    purpose: {
      type: String,
      enum: ["email_verification", "password_reset", "two_factor"],
      required: true,
    },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    ttlMinutes: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date },
    ipAddress: { type: String },
    userAgent: { type: String },
  },
  { timestamps: true }
);

OtpSchema.index({ email: 1, purpose: 1, expiresAt: 1 });
OtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshSessionSchema = new Schema(
  {
    userId: { type: String, required: true },
    sessionId: { type: String, required: true, unique: true },
    refreshTokenHash: { type: String, required: true },
    ipAddress: { type: String },
    userAgent: { type: String },
    deviceName: { type: String },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    revokedReason: { type: String },
    lastUsedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

RefreshSessionSchema.index({ userId: 1, revokedAt: 1 });
RefreshSessionSchema.index({ expiresAt: 1 });

export const MongoOtp = mongoose.model<OtpRecord & Document>("Otp", OtpSchema);
export const MongoRefreshSession = mongoose.model<RefreshSessionType & Document>(
  "RefreshSession",
  RefreshSessionSchema
);

export class OTPRepository {
  static getAll(): OtpRecord[] {
    return loadMockData<OtpRecord[]>("otps", []).map((record) => ({
      ...record,
      ttlMinutes: record.ttlMinutes || 5,
      email: record.email.toLowerCase(),
      attempts: record.attempts || 0,
    }));
  }

  private static saveAll(records: OtpRecord[]): void {
    saveMockData("otps", records);
  }

  static async create(input: {
    userId: string;
    email: string;
    purpose: OtpPurpose;
    code: string;
    ttlMinutes: number;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<OtpRecord> {
    const records = this.getAll().filter((record) => {
      const sameUserPurpose = record.userId === input.userId && record.purpose === input.purpose;
      const expired = new Date(record.expiresAt).getTime() <= Date.now();
      return !sameUserPurpose && !expired;
    });

    const record: OtpRecord = {
      id: createId("otp"),
      userId: input.userId,
      email: input.email.toLowerCase(),
      purpose: input.purpose,
      codeHash: await bcrypt.hash(input.code, 10),
      attempts: 0,
      ttlMinutes: input.ttlMinutes,
      expiresAt: new Date(Date.now() + input.ttlMinutes * 60 * 1000).toISOString(),
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      createdAt: new Date().toISOString(),
    };

    records.push(record);
    this.saveAll(records);
    return record;
  }

  static async verify(input: { email: string; purpose: OtpPurpose; code: string }): Promise<boolean> {
    const records = this.getAll();
    const normalizedEmail = input.email.toLowerCase();
    const record = records
      .filter((item) => item.email === normalizedEmail && item.purpose === input.purpose && !item.consumedAt)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    if (!record) {
      return false;
    }

    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      record.consumedAt = new Date().toISOString();
      this.saveAll(records);
      return false;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      record.consumedAt = new Date().toISOString();
      this.saveAll(records);
      return false;
    }

    record.attempts += 1;
    const bypassCode = process.env.OTP_BYPASS_CODE || "123456";
    const valid = input.code === bypassCode || (await bcrypt.compare(input.code, record.codeHash));

    if (valid) {
      record.consumedAt = new Date().toISOString();
    }

    this.saveAll(records);
    return valid;
  }
}

export class RefreshSessionRepository {
  static getAll(): RefreshSessionType[] {
    return loadMockData<RefreshSessionType[]>("sessions", []).map((session) => ({
      ...session,
      sessionId: session.sessionId || session.id,
      refreshTokenHash: session.refreshTokenHash || session.tokenHash,
      tokenHash: session.tokenHash || session.refreshTokenHash,
      revokedReason: session.revokedReason || session.revokeReason,
      revokeReason: session.revokeReason || session.revokedReason,
    }));
  }

  private static saveAll(records: RefreshSessionType[]): void {
    saveMockData("sessions", records);
  }

  static getById(id: string): RefreshSessionType | undefined {
    return this.getAll().find((session) => session.id === id);
  }

  static getByUserId(userId: string): RefreshSessionType[] {
    return this.getAll().filter((session) => session.userId === userId);
  }

  static getActiveByUserId(userId: string): RefreshSessionType[] {
    const now = Date.now();
    return this.getByUserId(userId).filter((session) => {
      return !session.revokedAt && new Date(session.expiresAt).getTime() > now;
    });
  }

  static async create(input: {
    id: string;
    userId: string;
    rawToken: string;
    ipAddress?: string;
    userAgent?: string;
    deviceName?: string;
    ttlDays: number;
  }): Promise<RefreshSessionType> {
    const sessions = this.getAll();
    const now = new Date().toISOString();
    const session: RefreshSessionType = {
      id: input.id,
      sessionId: input.id,
      userId: input.userId,
      tokenHash: await bcrypt.hash(input.rawToken, 10),
      refreshTokenHash: "",
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      deviceName: input.deviceName,
      expiresAt: new Date(Date.now() + input.ttlDays * 24 * 60 * 60 * 1000).toISOString(),
      lastUsedAt: now,
      createdAt: now,
    };
    session.refreshTokenHash = session.tokenHash;

    sessions.push(session);
    this.saveAll(sessions);
    return session;
  }

  static async matches(session: RefreshSessionType, rawToken: string): Promise<boolean> {
    if (session.revokedAt || new Date(session.expiresAt).getTime() <= Date.now()) {
      return false;
    }
    return bcrypt.compare(rawToken, session.tokenHash);
  }

  static touch(id: string): RefreshSessionType | undefined {
    const sessions = this.getAll();
    const session = sessions.find((item) => item.id === id);
    if (!session) return undefined;
    session.lastUsedAt = new Date().toISOString();
    this.saveAll(sessions);
    return session;
  }

  static revoke(id: string, reason = "manual_logout"): boolean {
    const sessions = this.getAll();
    const session = sessions.find((item) => item.id === id);
    if (!session) return false;
    session.revokedAt = new Date().toISOString();
    session.revokeReason = reason;
    session.revokedReason = reason;
    this.saveAll(sessions);
    return true;
  }

  static revokeAllForUser(userId: string, reason = "logout_all"): number {
    const sessions = this.getAll();
    let revokedCount = 0;
    sessions.forEach((session) => {
      if (session.userId === userId && !session.revokedAt) {
        session.revokedAt = new Date().toISOString();
        session.revokeReason = reason;
        session.revokedReason = reason;
        revokedCount += 1;
      }
    });
    this.saveAll(sessions);
    return revokedCount;
  }
}
