import mongoose, { Schema, Document } from "mongoose";
import { loadMockData, saveMockData } from "../config/db";

export interface OrderItem {
  subOrderId?: string;
  productId: string;
  variantSku?: string;
  name: string;
  image: string;
  price: number;
  priceSnapshot?: number;
  quantity: number;
  size: number;
  color: string;
  sellerId: string;
  storeName: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled" | "returned" | "replacement";
  deliveryDate?: string;
  trackingId?: string;
  refunded: boolean;
}

export interface OrderType {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  shippingAddress: {
    name: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  paymentMethod: "stripe" | "razorpay" | "wallet" | "cod" | "emi";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  payment?: {
    method: "stripe" | "razorpay" | "wallet" | "cod" | "emi";
    provider?: string;
    status: "pending" | "paid" | "failed" | "refunded";
    transactionId?: string;
  };
  transactionId?: string;
  subTotal: number;
  tax: number; // GST 18% standard
  shippingFee: number;
  discount: number;
  grandTotal: number;
  couponCode?: string;
  status: "pending" | "placed" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "returned" | "refunded";
  returnState?: "none" | "requested" | "approved" | "picked_up" | "in_transit" | "received" | "refunded" | "rejected";
  refundState?: "none" | "pending" | "processed" | "failed";
  timeline: {
    status: string;
    description: string;
    timestamp: string;
  }[];
  createdAt: string;
}

const OrderSchema: Schema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customerId: { type: String, required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    items: [
      {
        subOrderId: { type: String },
        productId: { type: String, required: true },
        variantSku: { type: String },
        name: { type: String, required: true },
        image: { type: String, required: true },
        price: { type: Number, required: true },
        priceSnapshot: { type: Number },
        quantity: { type: Number, required: true },
        size: { type: Number, required: true },
        color: { type: String, required: true },
        sellerId: { type: String, required: true },
        storeName: { type: String, required: true },
        status: { type: String, default: "pending" },
        deliveryDate: { type: String },
        trackingId: { type: String },
        refunded: { type: Boolean, default: false },
      },
    ],
    shippingAddress: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
    },
    paymentMethod: { type: String, enum: ["stripe", "razorpay", "wallet", "cod", "emi"], required: true },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
    payment: {
      method: { type: String, enum: ["stripe", "razorpay", "wallet", "cod", "emi"] },
      provider: { type: String },
      status: { type: String, enum: ["pending", "paid", "failed", "refunded"] },
      transactionId: { type: String },
    },
    transactionId: { type: String },
    subTotal: { type: Number, required: true },
    tax: { type: Number, required: true },
    shippingFee: { type: Number, required: true },
    discount: { type: Number, required: true, default: 0 },
    grandTotal: { type: Number, required: true },
    couponCode: { type: String },
    status: {
      type: String,
      enum: ["pending", "placed", "paid", "processing", "shipped", "delivered", "cancelled", "returned", "refunded"],
      default: "pending",
    },
    returnState: {
      type: String,
      enum: ["none", "requested", "approved", "picked_up", "in_transit", "received", "refunded", "rejected"],
      default: "none",
    },
    refundState: { type: String, enum: ["none", "pending", "processed", "failed"], default: "none" },
    timeline: [
      {
        status: { type: String },
        description: { type: String },
        timestamp: { type: String },
      },
    ],
  },
  { timestamps: true }
);

OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ "items.sellerId": 1, status: 1 });

export const MongoOrder = mongoose.model<OrderType & Document>("Order", OrderSchema);

export class OrderRepository {
  static getAll(): OrderType[] {
    return loadMockData<OrderType[]>("orders", []);
  }

  static getById(id: string): OrderType | undefined {
    return this.getAll().find((o) => o.id === id);
  }

  static getByCustomerId(customerId: string): OrderType[] {
    return this.getAll().filter((o) => o.customerId === customerId);
  }

  static getBySellerId(sellerId: string): OrderType[] {
    // Return orders that contain at least one item from this seller
    return this.getAll().filter((o) => o.items.some((item) => item.sellerId === sellerId));
  }

  static save(order: OrderType): OrderType {
    const orders = this.getAll();
    const index = orders.findIndex((o) => o.id === order.id);
    if (index >= 0) {
      orders[index] = order;
    } else {
      orders.push(order);
    }
    saveMockData("orders", orders);
    return order;
  }

  static create(order: Omit<OrderType, "id" | "orderNumber" | "status" | "timeline" | "createdAt">): OrderType {
    const createdDate = new Date();
    // Delivery date estimation: 4 days from now
    const deliveryEstimation = new Date(createdDate.getTime() + 4 * 24 * 60 * 60 * 1000).toDateString();
    
    const newItems = order.items.map((item) => ({
      ...item,
      subOrderId: item.subOrderId || `SUB${Math.floor(100000 + Math.random() * 900000)}`,
      priceSnapshot: item.priceSnapshot ?? item.price,
      status: "pending" as const,
      trackingId: "SLX" + Math.floor(100000 + Math.random() * 900000).toString(),
      deliveryDate: deliveryEstimation,
      refunded: false,
    }));

    const orderNumber = "ORD" + Math.floor(10000000 + Math.random() * 90000000).toString();
    const newOrder: OrderType = {
      ...order,
      id: orderNumber,
      orderNumber,
      items: newItems,
      payment: {
        method: order.paymentMethod,
        provider: order.paymentMethod,
        status: order.paymentStatus,
        transactionId: order.transactionId,
      },
      status: order.paymentStatus === "paid" ? "paid" : "placed",
      returnState: "none",
      refundState: "none",
      timeline: [
        {
          status: "Order Placed",
          description: "Your order has been registered and is pending approval.",
          timestamp: createdDate.toISOString(),
        },
      ],
      createdAt: createdDate.toISOString(),
    };

    return this.save(newOrder);
  }
}
