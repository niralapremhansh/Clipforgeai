import { Request, Response } from "express";
import { OrderRepository, OrderType, OrderItem } from "../models/orderModel";
import { ProductRepository } from "../models/productModel";
import { UserRepository } from "../models/userModel";
import { CouponRepository } from "../models/miscModel";
import { AuthenticatedRequest } from "../middleware/authMiddleware";

export class OrderController {
  static getOrders(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      
      let orders;
      if (req.user.role === "admin" || req.user.role === "super_admin") {
        orders = OrderRepository.getAll();
      } else {
        orders = OrderRepository.getByCustomerId(req.user.id);
      }
      
      res.status(200).json(orders);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getOrderById(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });

      const order = OrderRepository.getById(req.params.id);
      if (!order) {
        return res.status(404).json({ message: "Order not found." });
      }

      // Check access permission (Admin, Customer who owns it, or Seller who has items in it)
      const isOwner = order.customerId === req.user.id;
      const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
      const isSeller = req.user.role === "seller" && order.items.some((i) => i.sellerId === req.user?.id);

      if (!isOwner && !isAdmin && !isSeller) {
        return res.status(403).json({ message: "Access forbidden." });
      }

      res.status(200).json(order);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static createOrder(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const customer = UserRepository.getById(req.user.id);
      if (!customer) return res.status(404).json({ message: "Customer not found." });

      const { items, shippingAddress, paymentMethod, couponCode, useWallet } = req.body;

      if (!items || items.length === 0) {
        return res.status(400).json({ message: "Cart items are required." });
      }

      let subTotal = 0;
      const verifiedItems: OrderItem[] = [];

      // Validate stock and compute subtotal
      for (const item of items) {
        const product = ProductRepository.getById(item.productId);
        if (!product) {
          return res.status(400).json({ message: `Product ${item.name} not found.` });
        }
        if (product.stock < item.quantity) {
          return res.status(400).json({ message: `Product ${product.name} is out of stock or insufficient.` });
        }

        // Deduct stock
        product.stock -= item.quantity;
        ProductRepository.save(product);

        const price = product.price;
        subTotal += price * item.quantity;

        verifiedItems.push({
          productId: product.id,
          name: product.name,
          image: product.images[0] || "",
          price: price,
          quantity: item.quantity,
          size: item.size || 8,
          color: item.color || "Black",
          sellerId: product.sellerId,
          storeName: product.storeName,
          status: "pending",
          refunded: false,
        });
      }

      // GST 18% standard
      const tax = parseFloat((subTotal * 0.18).toFixed(2));
      const shippingFee = subTotal > 3000 ? 0 : 150; // Free shipping above 3000

      // Calculate coupon discount
      let discount = 0;
      if (couponCode) {
        const coupon = CouponRepository.getByCode(couponCode);
        if (coupon) {
          discount = parseFloat((subTotal * (coupon.discountPercent / 100)).toFixed(2));
          if (coupon.maxDiscount && discount > coupon.maxDiscount) {
            discount = coupon.maxDiscount;
          }
        }
      }

      let grandTotal = subTotal + tax + shippingFee - discount;

      // Apply wallet deduction if selected
      let walletDeduction = 0;
      if (useWallet && customer.walletBalance > 0) {
        if (customer.walletBalance >= grandTotal) {
          walletDeduction = grandTotal;
          customer.walletBalance -= grandTotal;
          grandTotal = 0;
        } else {
          walletDeduction = customer.walletBalance;
          grandTotal -= customer.walletBalance;
          customer.walletBalance = 0;
        }
      }

      const order = OrderRepository.create({
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        items: verifiedItems,
        shippingAddress,
        paymentMethod,
        paymentStatus: paymentMethod === "cod" ? "pending" : "paid",
        subTotal,
        tax,
        shippingFee,
        discount: discount + walletDeduction,
        grandTotal,
        couponCode: couponCode || undefined,
        transactionId: paymentMethod === "cod" ? undefined : "TXN_" + Math.random().toString(36).substring(2, 12).toUpperCase(),
      });

      // Earn reward points (5% of items subtotal)
      const earnedRewardPoints = Math.round(subTotal * 0.05);
      customer.rewardPoints += earnedRewardPoints;
      UserRepository.save(customer);

      res.status(201).json({
        message: "Order placed successfully.",
        order,
        rewardPointsEarned: earnedRewardPoints,
        walletBalance: customer.walletBalance,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static applyCoupon(req: Request, res: Response) {
    try {
      const { code } = req.query;
      if (!code) {
        return res.status(400).json({ message: "Coupon code is required." });
      }

      const coupon = CouponRepository.getByCode(code as string);
      if (!coupon) {
        return res.status(400).json({ message: "Coupon code is invalid or has expired." });
      }

      res.status(200).json({
        valid: true,
        discountPercent: coupon.discountPercent,
        code: coupon.code,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static cancelOrder(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const order = OrderRepository.getById(req.params.id);

      if (!order) {
        return res.status(404).json({ message: "Order not found." });
      }

      if (order.customerId !== req.user.id && req.user.role !== "admin" && req.user.role !== "super_admin") {
        return res.status(403).json({ message: "Access forbidden." });
      }

      if (order.status === "delivered" || order.status === "cancelled") {
        return res.status(400).json({ message: `Cannot cancel an order with status: ${order.status}` });
      }

      // Restore product stocks
      for (const item of order.items) {
        const product = ProductRepository.getById(item.productId);
        if (product) {
          product.stock += item.quantity;
          ProductRepository.save(product);
        }
        item.status = "cancelled";
      }

      // Refund to wallet if prepaid
      if (order.paymentStatus === "paid") {
        const customer = UserRepository.getById(order.customerId);
        if (customer) {
          customer.walletBalance += order.grandTotal;
          UserRepository.save(customer);
        }
        order.paymentStatus = "refunded";
      }

      order.status = "cancelled";
      order.timeline.push({
        status: "Cancelled",
        description: "The order has been cancelled and refund processed (if applicable).",
        timestamp: new Date().toISOString(),
      });

      OrderRepository.save(order);

      res.status(200).json({ message: "Order cancelled successfully.", order });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static returnOrder(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const order = OrderRepository.getById(req.params.id);

      if (!order) {
        return res.status(404).json({ message: "Order not found." });
      }

      if (order.customerId !== req.user.id) {
        return res.status(403).json({ message: "Access forbidden." });
      }

      if (order.status !== "delivered") {
        return res.status(400).json({ message: "Returns can only be requested for delivered orders." });
      }

      order.status = "returned";
      order.timeline.push({
        status: "Return Requested",
        description: "Return/replacement pickup has been scheduled.",
        timestamp: new Date().toISOString(),
      });

      // Update all items to returned
      for (const item of order.items) {
        item.status = "returned";
      }

      // Refund to wallet
      const customer = UserRepository.getById(order.customerId);
      if (customer) {
        customer.walletBalance += order.grandTotal;
        UserRepository.save(customer);
      }
      order.paymentStatus = "refunded";

      OrderRepository.save(order);

      res.status(200).json({ message: "Return processed. Funds refunded to marketplace wallet.", order });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getWallet(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const user = UserRepository.getById(req.user.id);
      if (!user) return res.status(404).json({ message: "User not found." });

      res.status(200).json({
        walletBalance: user.walletBalance,
        rewardPoints: user.rewardPoints,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static checkoutSession(req: AuthenticatedRequest, res: Response) {
    // simulated session creation
    try {
      const { orderData } = req.body;
      res.status(200).json({
        sessionId: "sim_stripe_sess_" + Math.random().toString(36).substring(2, 15),
        paymentUrl: "https://stripe.com/simulated-checkout",
        razorpayOrderId: "rzp_order_" + Math.random().toString(36).substring(2, 10).toUpperCase(),
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }
}
