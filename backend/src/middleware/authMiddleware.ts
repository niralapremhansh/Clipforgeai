import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UserRepository, UserRole } from "../models/userModel";

const JWT_SECRET = process.env.JWT_SECRET || "enterprise_marketplace_jwt_secret_key_123456";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
  };
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Access denied. Token missing." });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      email: string;
      role: UserRole;
      type?: string;
    };

    if (decoded.type && decoded.type !== "access") {
      return res.status(401).json({ message: "Access denied. Invalid token type." });
    }

    const user = UserRepository.getById(decoded.id);
    if (!user || user.status === "blocked") {
      return res.status(401).json({ message: "Access denied. User is no longer active." });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Access denied. Invalid token." });
  }
}

export function roleMiddleware(roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized. Authentication required." });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden. Insufficient permissions." });
    }
    
    next();
  };
}
