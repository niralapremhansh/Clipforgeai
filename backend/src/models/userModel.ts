import mongoose, { Schema, Document } from "mongoose";
import bcrypt from "bcryptjs";
import { loadMockData, saveMockData } from "../config/db";

export type UserRole = "customer" | "seller" | "admin" | "super_admin";
export type UserStatus = "active" | "blocked" | "pending_verification";

export interface Address {
  id: string;
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  ipAddress?: string;
  userAgent?: string;
  deviceName?: string;
  success: boolean;
  reason?: string;
  createdAt: string;
}

export interface UserType {
  id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  profileImage?: string;
  googleId?: string;
  walletBalance: number;
  rewardPoints: number;
  referralCode?: string;
  referredBy?: string;
  addresses: Address[];
  otpCode?: string;
  otpExpiry?: number;
  isVerified: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt?: string;
  loginHistory: LoginHistoryEntry[];
  passwordChangedAt?: string;
  createdAt: string;
}

// Mongoose Schema for MongoDB fallback
const UserSchema: Schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["customer", "seller", "admin", "super_admin"], default: "customer" },
    status: { type: String, enum: ["active", "blocked", "pending_verification"], default: "pending_verification" },
    profileImage: { type: String },
    googleId: { type: String },
    walletBalance: { type: Number, default: 0 },
    rewardPoints: { type: Number, default: 0 },
    referralCode: { type: String },
    referredBy: { type: String },
    addresses: [
      {
        id: { type: String },
        name: { type: String },
        phone: { type: String },
        street: { type: String },
        city: { type: String },
        state: { type: String },
        postalCode: { type: String },
        country: { type: String },
        isDefault: { type: Boolean },
      },
    ],
    otpCode: { type: String },
    otpExpiry: { type: Number },
    isVerified: { type: Boolean, default: false },
    twoFactorEnabled: { type: Boolean, default: false },
    lastLoginAt: { type: String },
    loginHistory: [
      {
        id: { type: String },
        ipAddress: { type: String },
        userAgent: { type: String },
        deviceName: { type: String },
        success: { type: Boolean },
        reason: { type: String },
        createdAt: { type: String },
      },
    ],
    passwordChangedAt: { type: String },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, status: 1 });
UserSchema.index({ referralCode: 1 }, { unique: true, sparse: true });
UserSchema.index({ googleId: 1 }, { unique: true, sparse: true });

export const MongoUser = mongoose.model<UserType & Document>("User", UserSchema);

// In-Memory & File Mock User Repository
export class UserRepository {
  private static normalize(user: UserType): UserType {
    const isVerified = Boolean(user.isVerified);
    return {
      ...user,
      role: user.role || "customer",
      status: user.status || (isVerified ? "active" : "pending_verification"),
      email: user.email.toLowerCase(),
      walletBalance: user.walletBalance ?? 0,
      rewardPoints: user.rewardPoints ?? 0,
      addresses: user.addresses || [],
      isVerified,
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      loginHistory: user.loginHistory || [],
      createdAt: user.createdAt || new Date().toISOString(),
    };
  }

  static getAll(): UserType[] {
    return loadMockData<UserType[]>("users", []).map((user) => this.normalize(user));
  }

  static getById(id: string): UserType | undefined {
    return this.getAll().find((u) => u.id === id);
  }

  static getByEmail(email: string): UserType | undefined {
    return this.getAll().find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  static getByReferralCode(code: string): UserType | undefined {
    return this.getAll().find((u) => u.referralCode === code.toUpperCase());
  }

  static save(user: UserType): UserType {
    const users = this.getAll();
    const normalizedUser = this.normalize(user);
    const index = users.findIndex((u) => u.id === normalizedUser.id);
    if (index >= 0) {
      users[index] = normalizedUser;
    } else {
      users.push(normalizedUser);
    }
    saveMockData("users", users);
    return normalizedUser;
  }

  static async create(user: Omit<UserType, "id" | "createdAt" | "walletBalance" | "rewardPoints" | "addresses" | "isVerified" | "status" | "twoFactorEnabled" | "loginHistory">): Promise<UserType> {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(user.passwordHash, salt);
    
    const newUser: UserType = {
      ...user,
      id: Math.random().toString(36).substring(2, 11),
      passwordHash: hash,
      walletBalance: 0,
      rewardPoints: 100, // Welcome reward points
      referralCode: "SL" + Math.random().toString(36).substring(2, 7).toUpperCase(),
      addresses: [],
      isVerified: false,
      status: "pending_verification",
      twoFactorEnabled: false,
      loginHistory: [],
      createdAt: new Date().toISOString(),
    };

    return this.save(newUser);
  }
}
