import { Response } from "express";
import { UserRepository, UserRole, UserType } from "../models/userModel";
import { SellerRepository } from "../models/sellerModel";
import { ProductRepository } from "../models/productModel";
import { OrderRepository } from "../models/orderModel";
import { AuditLogRepository } from "../models/miscModel";
import { RefreshSessionRepository } from "../models/authModel";
import { AuthenticatedRequest } from "../middleware/authMiddleware";

function sanitizeUser(user: UserType) {
  const { passwordHash, otpCode, otpExpiry, ...safeUser } = user;
  return safeUser;
}

export class AdminController {
  static getDashboardStats(req: AuthenticatedRequest, res: Response) {
    try {
      const users = UserRepository.getAll();
      const sellers = SellerRepository.getAll();
      const products = ProductRepository.getAll();
      const orders = OrderRepository.getAll();
      const auditLogs = AuditLogRepository.getAll();

      // Platform metrics
      const totalRevenue = orders.reduce((sum, o) => (o.paymentStatus === "paid" ? sum + o.grandTotal : sum), 0);
      
      // Admin commission is 10% on average
      const adminCommissions = orders.reduce((sum, o) => {
        if (o.paymentStatus === "paid") {
          const comm = o.items.reduce((sSum, item) => {
            const seller = sellers.find((s) => s.id === item.sellerId);
            const rate = seller ? seller.commissionRate : 0.10;
            return sSum + (item.price * item.quantity * rate);
          }, 0);
          return sum + comm;
        }
        return sum;
      }, 0);

      // System Monitoring data
      const systemHealth = {
        cpuUsage: "14%",
        memoryUsage: "48% (7.6GB / 16GB)",
        responseTime: "42ms",
        dbStatus: "Healthy (Primary replica synced)",
        redisStatus: "Connected",
      };

      // Fraud Alerts Simulation
      const fraudAlerts: any[] = [];
      orders.forEach((o) => {
        if (o.grandTotal > 40000) {
          fraudAlerts.push({
            id: "FRD_" + o.id,
            type: "High-Value Transaction",
            severity: "medium",
            message: `User ${o.customerEmail} placed order ${o.id} totaling ${o.grandTotal} INR.`,
            timestamp: o.createdAt,
          });
        }
        
        // Repetitive checkout attempt anomaly simulator
        const userOrders = orders.filter((x) => x.customerId === o.customerId);
        if (userOrders.length > 5) {
          fraudAlerts.push({
            id: "FRD_VEL_" + o.id,
            type: "Velocity Anomaly",
            severity: "high",
            message: `User ${o.customerEmail} has created ${userOrders.length} orders within a short window.`,
            timestamp: o.createdAt,
          });
        }
      });

      res.status(200).json({
        counters: {
          usersCount: users.length,
          sellersCount: sellers.length,
          productsCount: products.length,
          ordersCount: orders.length,
          totalRevenue: parseFloat(totalRevenue.toFixed(2)),
          commissionsEarned: parseFloat(adminCommissions.toFixed(2)),
        },
        systemHealth,
        fraudAlerts: fraudAlerts.slice(0, 10),
        auditLogs: auditLogs.slice(-15).reverse(), // Last 15 logs
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  // Users management
  static getUsers(req: AuthenticatedRequest, res: Response) {
    try {
      const users = UserRepository.getAll().map((u) => {
        const { passwordHash, ...safeUser } = u;
        return safeUser;
      });
      res.status(200).json(users);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateUserRole(req: AuthenticatedRequest, res: Response) {
    try {
      const { role } = req.body;
      const { userId } = req.params;
      const allowedRoles: UserRole[] = ["customer", "seller", "admin", "super_admin"];

      if (!allowedRoles.includes(role)) {
        return res.status(400).json({ message: "Invalid role." });
      }

      const user = UserRepository.getById(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      const oldRole = user.role;
      user.role = role;
      UserRepository.save(user);

      AuditLogRepository.create({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: "UPDATE_USER_ROLE",
        details: `Updated user ${user.email} role from ${oldRole} to ${role}.`,
      });

      res.status(200).json({ message: "User role updated successfully.", user: sanitizeUser(user) });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateUserStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const { status } = req.body;
      const { userId } = req.params;

      if (!["active", "blocked", "pending_verification"].includes(status)) {
        return res.status(400).json({ message: "Invalid user status." });
      }

      const user = UserRepository.getById(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      const oldStatus = user.status;
      user.status = status;
      if (status === "active") {
        user.isVerified = true;
      }
      UserRepository.save(user);

      if (status === "blocked") {
        RefreshSessionRepository.revokeAllForUser(user.id, "admin_blocked_user");
      }

      AuditLogRepository.create({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: "UPDATE_USER_STATUS",
        details: `Updated user ${user.email} status from ${oldStatus} to ${status}.`,
      });

      res.status(200).json({ message: "User status updated successfully.", user: sanitizeUser(user) });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static verifyUser(req: AuthenticatedRequest, res: Response) {
    try {
      const { userId } = req.params;
      const user = UserRepository.getById(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      user.isVerified = true;
      user.status = "active";
      user.otpCode = undefined;
      user.otpExpiry = undefined;
      UserRepository.save(user);

      AuditLogRepository.create({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: "VERIFY_USER",
        details: `Manually verified user ${user.email}.`,
      });

      res.status(200).json({ message: "User verified successfully.", user: sanitizeUser(user) });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  // Sellers approvals
  static getSellers(req: AuthenticatedRequest, res: Response) {
    try {
      const sellers = SellerRepository.getAll();
      res.status(200).json(sellers);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateSellerStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const { status } = req.body; // "approved", "rejected", "suspended"
      const { sellerId } = req.params;

      if (!["approved", "pending", "rejected", "suspended"].includes(status)) {
        return res.status(400).json({ message: "Invalid seller status." });
      }

      const seller = SellerRepository.getById(sellerId);
      if (!seller) {
        return res.status(404).json({ message: "Seller not found." });
      }

      seller.status = status;
      if (status === "approved") {
        seller.isVerified = true;
        
        // Find owner user and upgrade to seller role
        const user = UserRepository.getById(seller.userId);
        if (user) {
          user.role = "seller";
          UserRepository.save(user);
        }
      } else {
        seller.isVerified = false;
      }

      SellerRepository.save(seller);

      AuditLogRepository.create({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: "UPDATE_SELLER_STATUS",
        details: `Changed seller ${seller.storeName} status to ${status}.`,
      });

      res.status(200).json({ message: `Seller profile is now ${status}.`, seller });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  // Products approval vetting
  static getPendingProducts(req: AuthenticatedRequest, res: Response) {
    try {
      const products = ProductRepository.getAll().filter((p) => p.status === "pending" || !p.status);
      res.status(200).json(products);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateProductStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const { status } = req.body; // "approved", "rejected"
      const { productId } = req.params;

      if (!["approved", "rejected", "pending"].includes(status)) {
        return res.status(400).json({ message: "Invalid product status." });
      }

      const product = ProductRepository.getById(productId);
      if (!product) {
        return res.status(404).json({ message: "Product not found." });
      }

      product.status = status;
      ProductRepository.save(product);

      AuditLogRepository.create({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: "UPDATE_PRODUCT_APPROVAL",
        details: `Changed product ${product.name} approval to ${status}.`,
      });

      res.status(200).json({ message: `Product is now ${status}.`, product });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getAuditLogs(req: AuthenticatedRequest, res: Response) {
    try {
      const logs = AuditLogRepository.getAll();
      res.status(200).json(logs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }
}
