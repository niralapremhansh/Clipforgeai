import mongoose, { Schema, Document } from "mongoose";
import { loadMockData, saveMockData } from "../config/db";

export interface ProductVariant {
  id: string;
  sku?: string;
  size: string; // e.g. "8", "9", "XL", "L"
  color: string; // e.g. "Crimson Red", "Jet Black"
  stock: number;
  price?: number; // optional surcharge or override
  priceOverride?: number;
  images?: string[];
}

export interface ReviewType {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  sentiment?: "positive" | "negative" | "neutral";
  createdAt: string;
}

export interface QnAType {
  id: string;
  question: string;
  askedBy: string;
  answer?: string;
  answeredBy?: string;
  createdAt: string;
}

export interface ProductType {
  id: string;
  sellerId: string;
  storeName: string;
  name: string;
  slug?: string;
  brand: string;
  brandId?: string;
  category: string;
  categoryId?: string;
  subcategory: string;
  tags?: string[];
  description: string;
  specifications?: Record<string, string>;
  price: number;
  oldPrice?: number;
  images: string[];
  colors: string[];
  sizes: number[];
  variants: ProductVariant[];
  stock: number;
  rating: number;
  ratingAvg?: number;
  reviewsCount: number;
  ratingCount?: number;
  reviews: ReviewType[];
  qna: QnAType[];
  isFeatured: boolean;
  isSponsored: boolean;
  isFlashSale: boolean;
  status: "pending" | "approved" | "rejected" | "suspended";
  createdAt: string;
}

const ProductSchema: Schema = new Schema(
  {
    sellerId: { type: String, required: true },
    storeName: { type: String, required: true },
    name: { type: String, required: true },
    slug: { type: String },
    brand: { type: String, required: true },
    brandId: { type: String },
    category: { type: String, required: true },
    categoryId: { type: String },
    subcategory: { type: String, required: true },
    tags: [{ type: String }],
    description: { type: String, required: true },
    specifications: { type: Map, of: String },
    price: { type: Number, required: true },
    oldPrice: { type: Number },
    images: [{ type: String }],
    colors: [{ type: String }],
    sizes: [{ type: Number }],
    variants: [
      {
        id: { type: String },
        sku: { type: String },
        size: { type: String },
        color: { type: String },
        stock: { type: Number },
        price: { type: Number },
        priceOverride: { type: Number },
        images: [{ type: String }],
      },
    ],
    stock: { type: Number, required: true, default: 0 },
    rating: { type: Number, default: 5.0 },
    ratingAvg: { type: Number, default: 5.0 },
    reviewsCount: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    reviews: [
      {
        id: { type: String },
        userId: { type: String },
        userName: { type: String },
        rating: { type: Number },
        comment: { type: String },
        sentiment: { type: String },
        createdAt: { type: String },
      },
    ],
    qna: [
      {
        id: { type: String },
        question: { type: String },
        askedBy: { type: String },
        answer: { type: String },
        answeredBy: { type: String },
        createdAt: { type: String },
      },
    ],
    isFeatured: { type: Boolean, default: false },
    isSponsored: { type: Boolean, default: false },
    isFlashSale: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending" },
  },
  { timestamps: true }
);

ProductSchema.index({ sellerId: 1, status: 1 });
ProductSchema.index({ categoryId: 1, brandId: 1, status: 1 });
ProductSchema.index({ slug: 1 }, { unique: true, sparse: true });
ProductSchema.index({ name: "text", description: "text", tags: "text" });

export const MongoProduct = mongoose.model<ProductType & Document>("Product", ProductSchema);

export class ProductRepository {
  static getAll(): ProductType[] {
    return loadMockData<ProductType[]>("products", []);
  }

  static getById(id: string): ProductType | undefined {
    return this.getAll().find((p) => p.id === id);
  }

  static getBySellerId(sellerId: string): ProductType[] {
    return this.getAll().filter((p) => p.sellerId === sellerId);
  }

  static save(product: ProductType): ProductType {
    const products = this.getAll();
    product.slug = product.slug || product.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    product.ratingAvg = product.ratingAvg ?? product.rating;
    product.ratingCount = product.ratingCount ?? product.reviewsCount;
    const index = products.findIndex((p) => p.id === product.id);
    if (index >= 0) {
      products[index] = product;
    } else {
      products.push(product);
    }
    saveMockData("products", products);
    return product;
  }

  static delete(id: string): boolean {
    const products = this.getAll();
    const index = products.findIndex((p) => p.id === id);
    if (index >= 0) {
      products.splice(index, 1);
      saveMockData("products", products);
      return true;
    }
    return false;
  }

  static create(product: Omit<ProductType, "id" | "rating" | "reviewsCount" | "reviews" | "qna" | "status" | "createdAt">): ProductType {
    const newProduct: ProductType = {
      ...product,
      id: Math.random().toString(36).substring(2, 11),
      rating: 4.5, // Standard starting rating
      reviewsCount: 0,
      reviews: [],
      qna: [],
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    return this.save(newProduct);
  }
}
