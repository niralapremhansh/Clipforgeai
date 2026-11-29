import mongoose, { Schema, Document } from "mongoose";
import { loadMockData, saveMockData } from "../config/db";

// 1. Wishlist Structure
export interface WishlistItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  addedAt?: string;
}

export interface WishlistType {
  userId: string;
  items: WishlistItem[];
}

const WishlistSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    items: [
      {
        productId: { type: String, required: true },
        name: { type: String },
        image: { type: String },
        price: { type: Number },
        addedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const MongoWishlist = mongoose.model<WishlistType & Document>("Wishlist", WishlistSchema);

export class WishlistRepository {
  static getAll(): WishlistType[] {
    return loadMockData<WishlistType[]>("wishlists", []);
  }

  static getByUserId(userId: string): WishlistType {
    const list = this.getAll().find((w) => w.userId === userId);
    if (!list) {
      return { userId, items: [] };
    }
    return list;
  }

  static save(wishlist: WishlistType): WishlistType {
    const lists = this.getAll();
    const index = lists.findIndex((w) => w.userId === wishlist.userId);
    if (index >= 0) {
      lists[index] = wishlist;
    } else {
      lists.push(wishlist);
    }
    saveMockData("wishlists", lists);
    return wishlist;
  }
}

export interface CartItem {
  productId: string;
  sellerId: string;
  variantSku?: string;
  name: string;
  image: string;
  qty: number;
  priceSnapshot: number;
  addedAt: string;
}

export interface CartType {
  userId: string;
  items: CartItem[];
  updatedAt: string;
}

const CartSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    items: [
      {
        productId: { type: String, required: true },
        sellerId: { type: String, required: true },
        variantSku: { type: String },
        name: { type: String },
        image: { type: String },
        qty: { type: Number, required: true, min: 1 },
        priceSnapshot: { type: Number, required: true },
        addedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const MongoCart = mongoose.model<CartType & Document>("Cart", CartSchema);

export class CartRepository {
  static getAll(): CartType[] {
    return loadMockData<CartType[]>("carts", []);
  }

  static getByUserId(userId: string): CartType {
    const cart = this.getAll().find((item) => item.userId === userId);
    if (cart) return cart;
    return { userId, items: [], updatedAt: new Date().toISOString() };
  }

  static save(cart: CartType): CartType {
    const carts = this.getAll();
    const normalizedCart = { ...cart, updatedAt: new Date().toISOString() };
    const index = carts.findIndex((item) => item.userId === cart.userId);
    if (index >= 0) {
      carts[index] = normalizedCart;
    } else {
      carts.push(normalizedCart);
    }
    saveMockData("carts", carts);
    return normalizedCart;
  }

  static clear(userId: string): CartType {
    return this.save({ userId, items: [], updatedAt: new Date().toISOString() });
  }
}

export interface CategoryType {
  id: string;
  name: string;
  slug: string;
  parentId?: string;
}

const CategorySchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    parentId: { type: String },
  },
  { timestamps: true }
);

export const MongoCategory = mongoose.model<CategoryType & Document>("Category", CategorySchema);

export interface BrandType {
  id: string;
  name: string;
  slug: string;
}

const BrandSchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

export const MongoBrand = mongoose.model<BrandType & Document>("Brand", BrandSchema);

// 2. Coupon Structure
export interface CouponType {
  id: string;
  code: string;
  discountType?: "percent" | "fixed";
  discountValue?: number;
  discountPercent: number;
  maxDiscount?: number;
  minPurchaseAmount?: number;
  expiryDate: string;
  isActive: boolean;
  usageLimit?: number;
  perUserLimit?: number;
  sellerId?: string; // Empty if global admin coupon
}

const CouponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    discountType: { type: String, enum: ["percent", "fixed"], default: "percent" },
    discountValue: { type: Number },
    discountPercent: { type: Number, required: true },
    maxDiscount: { type: Number },
    minPurchaseAmount: { type: Number },
    expiryDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    usageLimit: { type: Number },
    perUserLimit: { type: Number },
    sellerId: { type: String },
  },
  { timestamps: true }
);

CouponSchema.index({ isActive: 1, expiryDate: 1 });

export const MongoCoupon = mongoose.model<CouponType & Document>("Coupon", CouponSchema);

export class CouponRepository {
  static getAll(): CouponType[] {
    return loadMockData<CouponType[]>("coupons", [
      {
        id: "WELCOME10",
        code: "WELCOME10",
        discountPercent: 10,
        expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        isActive: true,
      },
      {
        id: "SUPERDEAL30",
        code: "SUPERDEAL30",
        discountPercent: 30,
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        isActive: true,
      },
    ]);
  }

  static getByCode(code: string): CouponType | undefined {
    return this.getAll().find((c) => c.code.toUpperCase() === code.toUpperCase() && c.isActive);
  }

  static save(coupon: CouponType): CouponType {
    const coupons = this.getAll();
    const index = coupons.findIndex((c) => c.id === coupon.id);
    if (index >= 0) {
      coupons[index] = coupon;
    } else {
      coupons.push(coupon);
    }
    saveMockData("coupons", coupons);
    return coupon;
  }

  static delete(id: string): boolean {
    const coupons = this.getAll();
    const index = coupons.findIndex((c) => c.id === id);
    if (index >= 0) {
      coupons.splice(index, 1);
      saveMockData("coupons", coupons);
      return true;
    }
    return false;
  }
}

// 3. Notification Structure
export interface NotificationType {
  id: string;
  userId: string; // Target user or "all"
  title: string;
  body: string;
  read: boolean;
  readAt?: string;
  type: "order" | "promo" | "marketing" | "security" | "system";
  data?: Record<string, unknown>;
  createdAt: string;
}

const NotificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    read: { type: Boolean, default: false },
    readAt: { type: Date },
    type: { type: String, enum: ["order", "promo", "marketing", "security", "system"], default: "system" },
    data: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, readAt: 1 });

export const MongoNotification = mongoose.model<NotificationType & Document>(
  "Notification",
  NotificationSchema
);

export class NotificationRepository {
  static getAll(): NotificationType[] {
    return loadMockData<NotificationType[]>("notifications", []);
  }

  static getByUserId(userId: string): NotificationType[] {
    return this.getAll().filter((n) => n.userId === userId || n.userId === "all");
  }

  static save(notification: NotificationType): NotificationType {
    const notifications = this.getAll();
    const index = notifications.findIndex((n) => n.id === notification.id);
    if (index >= 0) {
      notifications[index] = notification;
    } else {
      notifications.push(notification);
    }
    saveMockData("notifications", notifications);
    return notification;
  }

  static create(notification: Omit<NotificationType, "id" | "read" | "createdAt">): NotificationType {
    const newNotif: NotificationType = {
      ...notification,
      id: Math.random().toString(36).substring(2, 11),
      read: false,
      createdAt: new Date().toISOString(),
    };
    return this.save(newNotif);
  }
}

// 4. Audit Log Structure
export interface AuditLogType {
  id: string;
  actorId: string;
  actorEmail: string;
  targetType?: string;
  targetId?: string;
  action: string;
  details: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  timestamp: string;
}

const AuditLogSchema = new Schema(
  {
    actorId: { type: String, required: true },
    actorEmail: { type: String, required: true },
    targetType: { type: String },
    targetId: { type: String },
    action: { type: String, required: true },
    details: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

AuditLogSchema.index({ actorId: 1, timestamp: -1 });
AuditLogSchema.index({ targetType: 1, targetId: 1, timestamp: -1 });

export const MongoAuditLog = mongoose.model<AuditLogType & Document>("AuditLog", AuditLogSchema);

export class AuditLogRepository {
  static getAll(): AuditLogType[] {
    return loadMockData<AuditLogType[]>("auditlogs", []);
  }

  static create(log: Omit<AuditLogType, "id" | "timestamp">): AuditLogType {
    const logs = this.getAll();
    const newLog: AuditLogType = {
      ...log,
      id: "LOG" + Math.floor(100000 + Math.random() * 900000).toString(),
      timestamp: new Date().toISOString(),
    };
    logs.push(newLog);
    saveMockData("auditlogs", logs);
    return newLog;
  }
}
