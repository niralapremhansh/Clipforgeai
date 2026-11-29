# Module 01 - Architecture, Database, Auth, OTP, and User Management

This module is the foundation for the StepLux multi-vendor marketplace. It turns the existing footwear app into a production-shaped marketplace skeleton with customer, seller, admin, and super-admin identity flows.

## System Architecture

```mermaid
flowchart LR
  Web[Next.js Frontend] --> API[Express REST API]
  API --> Auth[Auth, OTP, Sessions]
  API --> Catalog[Products, Search, Reviews]
  API --> Orders[Cart, Checkout, Orders]
  API --> Seller[Seller Panel]
  API --> Admin[Admin Panel]
  Auth --> MockStore[(Local JSON Mock Store)]
  Catalog --> MockStore
  Orders --> MockStore
  Seller --> MockStore
  Admin --> MockStore
  API -. production .-> Mongo[(MongoDB Atlas)]
  API -. production .-> Redis[(Redis Cache)]
  API -. production .-> Cloudinary[(Cloudinary)]
  API -. production .-> Payments[Razorpay, Stripe, UPI, COD]
  API -. production .-> Mail[Nodemailer / Gmail SMTP]
```

## Folder Structure

```text
beginner-footwear-ecommerce/
  backend/
    src/
      config/          Database adapters and mock JSON persistence
      controllers/     Auth, user, product, order, seller, admin logic
      middleware/      JWT authentication and role authorization
      models/          Domain types, Mongoose schemas, mock repositories
      routes/          REST route definitions
      utils/           OTP, invoice, AI helper utilities
      server.ts        API bootstrap, module wiring, seed data
    data/              Local mock collections for development
  frontend/
    src/app/           Next.js App Router pages
    src/components/    Navbar, footer, chatbot, voice search
    src/context/       Cart, wishlist, compare, session state
  docs/
    MODULE_01_ARCHITECTURE_AUTH_USER.md
```

## Database Collections

The current implementation uses JSON-backed repositories for local development and Mongoose schemas for MongoDB migration. Module 01 covers these collections:

| Collection | Purpose | Important indexes |
| --- | --- | --- |
| `users` | Customer, seller, admin, and super-admin accounts | `email`, `role`, `status`, `referralCode` |
| `otps` | Hashed OTP records for email verification, password reset, and 2FA | `email + purpose`, `expiresAt`, `consumedAt` |
| `sessions` | Hashed refresh-token sessions with rotation and revocation | `userId`, `expiresAt`, `revokedAt` |
| `notifications` | User security/system notifications | `userId`, `createdAt`, `read` |
| `auditlogs` | Admin security and moderation activity | `actorId`, `timestamp`, `action` |
| `sellers` | Seller KYC, GST, payout, and verification state | `userId`, `status`, `gstin` |
| `products` | Product catalog, variants, reviews, Q&A | `sellerId`, `category`, `brand`, `status` |
| `orders` | Checkout, tracking, payments, returns | `customerId`, `items.sellerId`, `status` |

## User Schema Foundation

```ts
type UserRole = "customer" | "seller" | "admin" | "super_admin";
type UserStatus = "active" | "blocked" | "pending_verification";

interface UserType {
  id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  walletBalance: number;
  rewardPoints: number;
  addresses: Address[];
  isVerified: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt?: string;
  loginHistory: LoginHistoryEntry[];
  passwordChangedAt?: string;
  createdAt: string;
}
```

## Auth API

Base URL: `http://localhost:5000/api/auth`

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/register` | Create customer or seller account and send email verification OTP |
| `POST` | `/login` | Password login; returns token pair or 2FA/verification requirement |
| `POST` | `/verify-otp` | Verify email OTP and activate account |
| `POST` | `/resend-otp` | Resend email, password reset, or 2FA OTP |
| `POST` | `/forgot-password` | Send password reset OTP |
| `POST` | `/reset-password` | Reset password using OTP and revoke old sessions |
| `POST` | `/verify-2fa` | Complete two-factor login after password check |
| `PATCH` | `/2fa` | Enable or disable email OTP two-factor authentication |
| `POST` | `/refresh` | Rotate refresh token and issue a new access token |
| `POST` | `/logout` | Revoke one refresh session |
| `POST` | `/logout-all` | Revoke all sessions for the authenticated user |
| `POST` | `/google` | Mock Google login/registration handoff |

Successful logins return both `accessToken` and `refreshToken`. The legacy `token` field is also returned for existing frontend compatibility.

## User Management API

Base URLs: `http://localhost:5000/api/users` and compatibility alias `http://localhost:5000/api/user`

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/me` | Read safe profile details |
| `PATCH` | `/me` | Update name, phone, or profile image |
| `GET` | `/addresses` | List saved addresses |
| `POST` | `/addresses` | Add address |
| `PUT` | `/addresses/:addressId` | Update address |
| `DELETE` | `/addresses/:addressId` | Delete address |
| `PUT` | `/addresses/:addressId/default` | Set default address |
| `GET` | `/notifications` | List account notifications |
| `PATCH` | `/notifications/:notificationId/read` | Mark notification as read |
| `GET` | `/security` | Read 2FA status, login history, and active sessions |
| `DELETE` | `/security/sessions/:sessionId` | Revoke one active session |

## Cart And Wishlist API

Base URLs: `http://localhost:5000/api/cart` and `http://localhost:5000/api/wishlist`

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/cart` | Read the authenticated user's seller-split cart |
| `POST` | `/api/cart/items` | Add or increment a cart item |
| `PATCH` | `/api/cart/items/:productId` | Update item quantity |
| `DELETE` | `/api/cart/items/:productId` | Remove one cart item |
| `DELETE` | `/api/cart` | Clear the cart |
| `GET` | `/api/wishlist` | Read the authenticated user's wishlist |
| `POST` | `/api/wishlist/items` | Add a product snapshot to wishlist |
| `DELETE` | `/api/wishlist/items/:productId` | Remove a wishlist item |

## Admin User Controls

Base URL: `http://localhost:5000/api/admin`

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/users` | List sanitized user accounts |
| `PUT` | `/users/:userId/role` | Change role |
| `PUT` | `/users/:userId/status` | Activate, block, or mark pending verification |
| `PUT` | `/users/:userId/verify` | Manually verify account |
| `GET` | `/logs` | Read audit trail |

Blocking a user revokes all active refresh sessions immediately.

## Local Test Credentials

| Role | Email | Password |
| --- | --- | --- |
| Super Admin | `admin@marketplace.com` | `admin123` |
| Seller | `nike.store@nike.com` | `seller123` |
| Customer | `jane@gmail.com` | `user123` |

In development, OTPs are printed to the backend terminal. The mock bypass code is `123456` unless `OTP_BYPASS_CODE` is changed.

## Run Commands

```bash
npm run build --prefix backend
npm run dev --prefix backend
npm run dev --prefix frontend
```
