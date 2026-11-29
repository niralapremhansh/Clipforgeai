import { Response } from "express";
import { UserRepository, UserType, Address } from "../models/userModel";
import { NotificationRepository } from "../models/miscModel";
import { RefreshSessionRepository } from "../models/authModel";
import { AuthenticatedRequest } from "../middleware/authMiddleware";

function sanitizeUser(user: UserType) {
  const { passwordHash, otpCode, otpExpiry, ...safeUser } = user;
  return safeUser;
}

function requireCurrentUser(req: AuthenticatedRequest, res: Response): UserType | undefined {
  if (!req.user) {
    res.status(401).json({ message: "Auth required." });
    return undefined;
  }

  const user = UserRepository.getById(req.user.id);
  if (!user) {
    res.status(404).json({ message: "User not found." });
    return undefined;
  }

  return user;
}

function normalizeAddress(input: Partial<Address>, existing?: Address): Address {
  return {
    id: existing?.id || `addr_${Math.random().toString(36).substring(2, 10)}`,
    name: input.name || existing?.name || "",
    phone: input.phone || existing?.phone || "",
    street: input.street || existing?.street || "",
    city: input.city || existing?.city || "",
    state: input.state || existing?.state || "",
    postalCode: input.postalCode || existing?.postalCode || "",
    country: input.country || existing?.country || "India",
    isDefault: Boolean(input.isDefault ?? existing?.isDefault),
  };
}

export class UserController {
  static getProfile(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      res.status(200).json({ user: sanitizeUser(user) });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateProfile(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const { name, phone, profileImage } = req.body;
      if (name) user.name = String(name).trim();
      if (phone) user.phone = String(phone).trim();
      if (profileImage) user.profileImage = String(profileImage).trim();

      UserRepository.save(user);

      res.status(200).json({
        message: "Profile updated successfully.",
        user: sanitizeUser(user),
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static listAddresses(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      res.status(200).json(user.addresses || []);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static addAddress(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const address = normalizeAddress(req.body);
      const requiredFields = ["name", "phone", "street", "city", "state", "postalCode"];
      const missingField = requiredFields.find((field) => !address[field as keyof Address]);
      if (missingField) {
        return res.status(400).json({ message: `${missingField} is required.` });
      }

      if (address.isDefault || user.addresses.length === 0) {
        user.addresses = user.addresses.map((item) => ({ ...item, isDefault: false }));
        address.isDefault = true;
      }

      user.addresses.push(address);
      UserRepository.save(user);

      res.status(201).json({
        message: "Address added successfully.",
        address,
        addresses: user.addresses,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static updateAddress(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const index = user.addresses.findIndex((address) => address.id === req.params.addressId);
      if (index === -1) {
        return res.status(404).json({ message: "Address not found." });
      }

      const updatedAddress = normalizeAddress(req.body, user.addresses[index]);

      if (updatedAddress.isDefault) {
        user.addresses = user.addresses.map((item) => ({ ...item, isDefault: false }));
      }

      user.addresses[index] = updatedAddress;
      UserRepository.save(user);

      res.status(200).json({
        message: "Address updated successfully.",
        address: updatedAddress,
        addresses: user.addresses,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static deleteAddress(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const address = user.addresses.find((item) => item.id === req.params.addressId);
      if (!address) {
        return res.status(404).json({ message: "Address not found." });
      }

      user.addresses = user.addresses.filter((item) => item.id !== req.params.addressId);
      if (address.isDefault && user.addresses.length > 0) {
        user.addresses[0].isDefault = true;
      }

      UserRepository.save(user);
      res.status(200).json({ message: "Address deleted successfully.", addresses: user.addresses });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static setDefaultAddress(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const address = user.addresses.find((item) => item.id === req.params.addressId);
      if (!address) {
        return res.status(404).json({ message: "Address not found." });
      }

      user.addresses = user.addresses.map((item) => ({
        ...item,
        isDefault: item.id === req.params.addressId,
      }));
      UserRepository.save(user);

      res.status(200).json({ message: "Default address updated.", addresses: user.addresses });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static listNotifications(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const notifications = NotificationRepository.getByUserId(user.id).sort((a, b) => {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      res.status(200).json(notifications);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static markNotificationRead(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const notification = NotificationRepository.getAll().find((item) => {
        return item.id === req.params.notificationId && (item.userId === user.id || item.userId === "all");
      });

      if (!notification) {
        return res.status(404).json({ message: "Notification not found." });
      }

      notification.read = true;
      NotificationRepository.save(notification);

      res.status(200).json({ message: "Notification marked as read.", notification });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static getSecuritySummary(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const sessions = RefreshSessionRepository.getActiveByUserId(user.id).map((session) => ({
        id: session.id,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        deviceName: session.deviceName,
        createdAt: session.createdAt,
        lastUsedAt: session.lastUsedAt,
        expiresAt: session.expiresAt,
      }));

      res.status(200).json({
        twoFactorEnabled: user.twoFactorEnabled,
        lastLoginAt: user.lastLoginAt,
        passwordChangedAt: user.passwordChangedAt,
        loginHistory: user.loginHistory || [],
        activeSessions: sessions,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }

  static revokeSession(req: AuthenticatedRequest, res: Response) {
    try {
      const user = requireCurrentUser(req, res);
      if (!user) return;

      const session = RefreshSessionRepository.getById(req.params.sessionId);
      if (!session || session.userId !== user.id) {
        return res.status(404).json({ message: "Session not found." });
      }

      RefreshSessionRepository.revoke(session.id, "user_revoked");
      res.status(200).json({ message: "Session revoked successfully." });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  }
}
