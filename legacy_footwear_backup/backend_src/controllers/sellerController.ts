import { Response } from "express";
import { SellerRepository, SellerType } from "../models/sellerModel";
import { ProductRepository, ProductType } from "../models/productModel";
import { OrderRepository } from "../models/orderModel";
import { CouponRepository, CouponType } from "../models/miscModel";
import { AuthenticatedRequest } from "../middleware/authMiddleware";
import { generateGSTInvoice, forecastSales } from "../utils/helpers";

export class SellerController {
  static registerSeller(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      
      const { companyName, storeName, storeDescription, gstin, businessAddress, bankAccount } = req.body;

      const existingSeller = SellerRepository.getByUserId(req.user.id);
      if (existingSeller) {
        return res.status(400).json({ message: "You are already registered as a seller." });
      }

      const seller = SellerRepository.create({
        userId: req.user.id,
        companyName,
        storeName,
        storeDescription,
        gstin,
        businessAddress,
        bankAccount,
      });

      res.status(201).json({
        message: "Seller registration submitted successfully. Admin review is pending.",
        seller,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getDashboard(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });

      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) {
        return res.status(404).json({ message: "Seller profile not found." });
      }

      const products = ProductRepository.getBySellerId(seller.id);
      const orders = OrderRepository.getBySellerId(seller.id);

      // Calculations
      let totalSales = 0;
      let itemsSold = 0;
      const recentSalesHistory: { date: string; amount: number }[] = [];

      // Generate simulated daily sales for last 7 days
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      days.forEach((day) => {
        recentSalesHistory.push({
          date: day,
          amount: Math.floor(10000 + Math.random() * 40000),
        });
      });

      orders.forEach((o) => {
        if (o.paymentStatus === "paid" || o.paymentStatus === "refunded") {
          const sellerItems = o.items.filter((item) => item.sellerId === seller.id);
          const totalVal = sellerItems.reduce((acc, i) => acc + i.price * i.quantity, 0);
          totalSales += totalVal;
          itemsSold += sellerItems.reduce((acc, i) => acc + i.quantity, 0);
        }
      });

      // Update seller state
      seller.totalSales = totalSales;
      seller.totalEarnings = parseFloat((totalSales * (1 - seller.commissionRate)).toFixed(2));
      seller.pendingPayout = parseFloat((seller.totalEarnings * 0.2).toFixed(2)); // mock pending 20%
      SellerRepository.save(seller);

      const forecast = forecastSales([...recentSalesHistory]);

      res.status(200).json({
        seller,
        stats: {
          totalSales,
          totalEarnings: seller.totalEarnings,
          pendingPayout: seller.pendingPayout,
          productsCount: products.length,
          ordersCount: orders.length,
          itemsSold,
        },
        salesHistory: recentSalesHistory,
        forecast,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getProducts(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const products = ProductRepository.getBySellerId(seller.id);
      res.status(200).json(products);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static createProduct(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const { name, brand, category, subcategory, description, price, oldPrice, images, colors, sizes, stock, variants } = req.body;

      const product = ProductRepository.create({
        sellerId: seller.id,
        storeName: seller.storeName,
        name,
        brand,
        category,
        subcategory,
        description,
        price: parseFloat(price),
        oldPrice: oldPrice ? parseFloat(oldPrice) : undefined,
        images: images || ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80"],
        colors: colors || ["Black"],
        sizes: sizes || [7, 8, 9, 10],
        variants: variants || [],
        stock: parseInt(stock),
        isFeatured: false,
        isSponsored: false,
        isFlashSale: false,
      });

      res.status(201).json({
        message: "Product submitted successfully. Pending Admin vetting.",
        product,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static bulkUploadProducts(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const { csvText } = req.body;
      if (!csvText) {
        return res.status(400).json({ message: "CSV content is required." });
      }

      // Simple CSV parser
      const lines = csvText.split("\n");
      const headers = lines[0].split(",");
      const addedProducts: ProductType[] = [];

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const cols = lines[i].split(",");
        if (cols.length < 5) continue;

        const p = ProductRepository.create({
          sellerId: seller.id,
          storeName: seller.storeName,
          name: cols[0]?.replace(/"/g, "").trim(),
          brand: cols[1]?.replace(/"/g, "").trim(),
          category: cols[2]?.replace(/"/g, "").trim() || "Casual",
          subcategory: cols[3]?.replace(/"/g, "").trim() || "Sneakers",
          description: cols[4]?.replace(/"/g, "").trim() || "Imported footwear",
          price: parseFloat(cols[5]) || 999,
          oldPrice: cols[6] ? parseFloat(cols[6]) : undefined,
          images: [cols[7]?.replace(/"/g, "").trim() || "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80"],
          colors: ["Black", "White"],
          sizes: [7, 8, 9, 10],
          variants: [],
          stock: parseInt(cols[8]) || 50,
          isFeatured: false,
          isSponsored: false,
          isFlashSale: false,
        });

        addedProducts.push(p);
      }

      res.status(200).json({
        message: `Successfully uploaded and queued ${addedProducts.length} products for approval.`,
        productsCount: addedProducts.length,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getOrders(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const orders = OrderRepository.getBySellerId(seller.id);
      res.status(200).json(orders);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateShipmentStatus(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const { status } = req.body; // "processing", "shipped", "delivered"
      const { orderId } = req.params;

      const order = OrderRepository.getById(orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found." });
      }

      let updatedAny = false;
      order.items.forEach((item) => {
        if (item.sellerId === seller.id) {
          item.status = status;
          updatedAny = true;
        }
      });

      if (!updatedAny) {
        return res.status(400).json({ message: "No items matching seller in this order." });
      }

      // Update main order status if all items are updated
      const allStatuses = order.items.map((i) => i.status);
      if (allStatuses.every((s) => s === "delivered")) {
        order.status = "delivered";
      } else if (allStatuses.every((s) => s === "shipped" || s === "delivered")) {
        order.status = "shipped";
      } else {
        order.status = "processing";
      }

      order.timeline.push({
        status: status.charAt(0).toUpperCase() + status.slice(1),
        description: `Items dispatched from seller ${seller.storeName}.`,
        timestamp: new Date().toISOString(),
      });

      OrderRepository.save(order);
      res.status(200).json({ message: "Shipment status updated.", order });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getInvoice(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const order = OrderRepository.getById(req.params.orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found." });
      }

      const invoice = generateGSTInvoice(order, seller.id, seller.companyName, seller.gstin);
      res.status(200).json(invoice);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static setupAds(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const { productId, budget, bidAmount } = req.body;
      const product = ProductRepository.getById(productId);

      if (!product || product.sellerId !== seller.id) {
        return res.status(400).json({ message: "Invalid product ID or not owned by you." });
      }

      product.isSponsored = true;
      ProductRepository.save(product);

      res.status(200).json({
        message: `Sponsored ad enabled for product: ${product.name}. Daily budget set to $${budget}.`,
        product,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getCoupons(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const coupons = CouponRepository.getAll().filter((c) => c.sellerId === seller.id);
      res.status(200).json(coupons);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static createCoupon(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ message: "Auth required." });
      const seller = SellerRepository.getByUserId(req.user.id);
      if (!seller) return res.status(403).json({ message: "Seller account not verified." });

      const { code, discountPercent, maxDiscount, minPurchaseAmount, expiryDays } = req.body;

      const coupon = CouponRepository.save({
        id: Math.random().toString(36).substring(2, 11),
        code: code.trim().toUpperCase(),
        discountPercent: parseFloat(discountPercent),
        maxDiscount: maxDiscount ? parseFloat(maxDiscount) : undefined,
        minPurchaseAmount: minPurchaseAmount ? parseFloat(minPurchaseAmount) : undefined,
        expiryDate: new Date(Date.now() + (expiryDays || 7) * 24 * 60 * 60 * 1000).toISOString(),
        isActive: true,
        sellerId: seller.id,
      });

      res.status(201).json({ message: "Coupon created successfully.", coupon });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }
}
