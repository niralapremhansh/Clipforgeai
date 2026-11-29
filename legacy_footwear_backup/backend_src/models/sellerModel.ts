import mongoose, { Schema, Document } from "mongoose";
import { loadMockData, saveMockData } from "../config/db";

export interface SellerType {
  id: string;
  userId: string;
  companyName: string;
  storeName: string;
  storeDescription: string;
  gstin: string;
  businessAddress: string;
  kyc?: {
    panNumber?: string;
    aadharLast4?: string;
    bankProofUrl?: string;
    kycStatus?: "pending" | "approved" | "rejected";
  };
  bankAccount: {
    accountNumber: string;
    ifsc: string;
    holderName: string;
  };
  payout?: {
    upiHandle?: string;
    payoutFrequency?: "daily" | "weekly" | "monthly";
  };
  isVerified: boolean;
  status: "pending" | "approved" | "rejected" | "suspended";
  commissionRate: number; // e.g., 0.10 (10%)
  rating: number;
  totalSales: number;
  totalEarnings: number;
  pendingPayout: number;
  createdAt: string;
}

const SellerSchema: Schema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    companyName: { type: String, required: true },
    storeName: { type: String, required: true },
    storeDescription: { type: String },
    gstin: { type: String, required: true },
    businessAddress: { type: String, required: true },
    kyc: {
      panNumber: { type: String },
      aadharLast4: { type: String },
      bankProofUrl: { type: String },
      kycStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    },
    bankAccount: {
      accountNumber: { type: String },
      ifsc: { type: String },
      holderName: { type: String },
    },
    payout: {
      upiHandle: { type: String },
      payoutFrequency: { type: String, enum: ["daily", "weekly", "monthly"] },
    },
    isVerified: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending" },
    commissionRate: { type: Number, default: 0.10 },
    rating: { type: Number, default: 5.0 },
    totalSales: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    pendingPayout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

SellerSchema.index({ gstin: 1 }, { unique: true, sparse: true });
SellerSchema.index({ status: 1 });

export const MongoSeller = mongoose.model<SellerType & Document>("Seller", SellerSchema);

export class SellerRepository {
  static getAll(): SellerType[] {
    return loadMockData<SellerType[]>("sellers", []);
  }

  static getById(id: string): SellerType | undefined {
    return this.getAll().find((s) => s.id === id);
  }

  static getByUserId(userId: string): SellerType | undefined {
    return this.getAll().find((s) => s.userId === userId);
  }

  static save(seller: SellerType): SellerType {
    const sellers = this.getAll();
    const index = sellers.findIndex((s) => s.id === seller.id);
    if (index >= 0) {
      sellers[index] = seller;
    } else {
      sellers.push(seller);
    }
    saveMockData("sellers", sellers);
    return seller;
  }

  static create(seller: Omit<SellerType, "id" | "isVerified" | "status" | "rating" | "totalSales" | "totalEarnings" | "pendingPayout" | "createdAt" | "commissionRate">): SellerType {
    const newSeller: SellerType = {
      ...seller,
      id: Math.random().toString(36).substring(2, 11),
      isVerified: false,
      status: "pending",
      commissionRate: 0.10,
      rating: 5.0,
      totalSales: 0,
      totalEarnings: 0,
      pendingPayout: 0,
      createdAt: new Date().toISOString(),
    };
    return this.save(newSeller);
  }
}
