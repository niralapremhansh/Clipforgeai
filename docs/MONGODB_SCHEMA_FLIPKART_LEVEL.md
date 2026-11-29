# StepLux — MongoDB Schema (Flipkart-level, Module 01 foundation)

> Scope: production-grade multi-vendor marketplace schema design.
> Backend currently uses JSON mock repos + partial Mongoose models; this document is the canonical blueprint.

## 0) Conventions
- **IDs**: use Mongo `_id` (ObjectId) everywhere.
- **Tenant boundaries**: Orders + returns are owned by a customer but contain seller splits.
- **Timestamps**: `createdAt`, `updatedAt` auto-managed by Mongoose.
- **Soft deletes**: `deletedAt` on high-cardinality collections where needed.
- **Security fields**: tokens/OTP codes stored as **hashes**.

## 1) `users`
Customer/Seller/Admin/Super Admin identities.

**Fields**
- `email` (string, unique, lowercase)
- `phone` (optional)
- `passwordHash` (string) — bcrypt/argon2 hash
- `googleId` (optional, unique sparse)
- `role` enum: `customer | seller | admin | super_admin`
- `status` enum: `active | blocked | pending_verification`
- `isVerified` (boolean)
- `twoFactorEnabled` (boolean)
- `walletBalance` (number, default 0)
- `rewardPoints` (number, default 0)
- `referralCode` (string, unique)
- `referredBy` (ObjectId refs users)
- `profileImage` (string url)
- `addresses` is kept as embedded or separate collection (see `addresses`)

**Indexes**
- `{ email: 1 }` unique
- `{ role: 1, status: 1 }`
- `{ referralCode: 1 }` unique
- `{ googleId: 1 }` unique sparse

## 2) `sellers`
Seller profile, GST/KYC, payout & verification.

**Fields**
- `userId` (ObjectId ref `users`, unique)
- `storeName`, `companyName`
- `storeDescription`
- `status` enum: `pending | approved | rejected | suspended`
- `gstin` (string, unique sparse)
- `kyc`:
  - `panNumber`
  - `aadharLast4`
  - `bankProofUrl`
  - `kycStatus` enum
- `commissionRate` (number)
- `payout`:
  - `bankAccount`: `{ accountNumber, ifsc, holderName }`
  - `upiHandle` optional
  - `payoutFrequency` optional
- `rating` (number)
- `totalSales` (number)
- `totalEarnings` (number)
- `pendingPayout` (number)

**Indexes**
- `{ userId: 1 }` unique
- `{ gstin: 1 }` unique sparse
- `{ status: 1 }`

## 3) `admins`
Optional separate collection if you want to isolate admin permissions.

**Fields**
- `userId` ref `users` unique
- `permissions` (array of permission keys)

**Indexes**
- `{ userId: 1 }` unique

## 4) `otps`
Purpose-scoped OTPs (hashed).

**Fields**
- `userId` ref `users`
- `email` (redundant for routing)
- `purpose` enum:
  - `email_verification`
  - `password_reset`
  - `two_factor`
- `codeHash` (string) — hash(OTP)
- `ttlMinutes` (number)
- `expiresAt` (date)
- `consumedAt` (date|null)
- `ipAddress`, `userAgent` (audit)

**Indexes**
- compound: `{ email: 1, purpose: 1, expiresAt: 1 }`
- `{ expiresAt: 1 }` TTL index (expireAfterSeconds)

## 5) `sessions`
Hashed refresh-token sessions.

**Fields**
- `userId` ref `users`
- `sessionId` (string)
- `refreshTokenHash` (string)
- `ipAddress`, `userAgent`
- `expiresAt` (date)
- `revokedAt` (date|null)
- `revokedReason` optional
- `deviceName` optional

**Indexes**
- `{ userId: 1, revokedAt: 1 }`
- `{ sessionId: 1 }` unique
- `{ expiresAt: 1 }`

## 6) `auditlogs`
Immutable admin/system audit trail.

**Fields**
- `actorId` ref `users`
- `targetType` string (e.g., `seller`, `product`, `order`)
- `targetId` (ObjectId string)
- `action` enum (e.g., `SELLER_VERIFY`, `USER_BLOCK`)
- `metadata` (object)
- `timestamp` date

**Indexes**
- `{ actorId: 1, timestamp: -1 }`
- `{ targetType: 1, targetId: 1, timestamp: -1 }`

## 7) `categories`, `brands`

### `categories`
- `name`, `slug`, `parentId` (optional)

Indexes:
- `{ slug: 1 }` unique

### `brands`
- `name`, `slug`

Indexes:
- `{ slug: 1 }` unique

## 8) `products`
Multi-vendor catalog.

**Fields**
- `sellerId` ref `sellers`
- `name`, `slug`
- `categoryId`, `brandId`
- `subcategory`, `tags`
- `description`
- `images[]` (Cloudinary urls)
- `specifications` (key-value object)
- `status` enum: `pending | approved | rejected | suspended`
- `isFeatured`, `isSponsored`, `isFlashSale`

**Variants/SKU**
- `variants[]`:
  - `sku`
  - `attributes`: `{ color, size }`
  - `stock`
  - `priceOverride` optional
  - `images[]` optional

**Reviews aggregation fields**
- `ratingAvg`, `ratingCount`
- (optional) store `popularityScore`

**Indexes**
- `{ sellerId: 1, status: 1 }`
- `{ categoryId: 1, brandId: 1, status: 1 }`
- `{ slug: 1 }` unique
- Full-text index on `{ name, description, tags }`

## 9) `reviews`
Verified reviews tied to completed orders.

**Fields**
- `productId`
- `sellerId`
- `userId` ref `users`
- `orderId` (optional)
- `rating` (1..5)
- `comment`
- `media[]` (photo/video urls)
- `isVerifiedPurchase` boolean
- `helpfulVotes` number
- `status` enum: `pending | approved | rejected | reported`

Indexes:
- `{ productId: 1, status: 1 }`
- `{ userId: 1, productId: 1 }` unique (user can review once)

## 10) `qa`
Q&A per product.

Fields:
- `productId`
- `question`, `askedBy`
- `answer`, `answeredBy`
- `status`

Indexes:
- `{ productId: 1 }`

## 11) `wishlist`
Per user, embedded items.

Fields:
- `userId` ref
- `items[]`:
  - `productId`
  - `addedAt`

Indexes:
- `{ userId: 1 }` unique

## 12) `cart`
Per user with seller-split.

Fields:
- `userId` unique
- `items[]`:
  - `productId`
  - `sellerId`
  - `variantSku`
  - `qty`
  - `priceSnapshot`

Indexes:
- `{ userId: 1 }` unique

## 13) `orders`
Order header + seller splits.

**Fields**
- `orderNumber` (unique)
- `customerId` ref users
- `status` enum:
  - `placed | paid | shipped | delivered | cancelled | returned | refunded`
- `payment`:
  - `method`, `provider`, `status`, `transactionId`
- `addresses`:
  - shipping + billing/GST
- `items[]` grouped by seller sub-orders:
  - `sellerId`
  - `subOrderId`
  - `productId`
  - `variantSku`
  - `qty`, `priceSnapshot`

**Returns/Refund tracking**
- `returnState` and `refundState` can be derived from `returns`/`refunds` collections.

Indexes:
- `{ customerId: 1, createdAt: -1 }`
- `{ status: 1, createdAt: -1 }`
- `{ "items.sellerId": 1, status: 1 }`

## 14) `returns`
Reverse logistics.

Fields:
- `orderId`
- `subOrderId`/`sellerId`
- `requestedBy` customer/seller
- `reason`
- `status`: `requested | approved | picked_up | in_transit | received | refunded | rejected`
- `pickupDetails`:
  - courier, labelId, tracking

Indexes:
- `{ orderId: 1 }`
- `{ sellerId: 1, status: 1 }`

## 15) `transactions`
Payment ledger.

Fields:
- `orderId`
- `provider` (stripe/razorpay)
- `method` (upi/card/wallet/cod)
- `amount` number
- `currency`
- `status` (pending/success/failed/refunded)
- `providerEventId` unique for idempotency

Indexes:
- `{ providerEventId: 1 }` unique
- `{ orderId: 1 }`

## 16) `coupons`
Discount codes.

Fields:
- `code` unique
- `discountType`: percent/fixed
- `discountValue`
- `minPurchaseAmount`
- `expiryDate`
- `isActive` boolean
- `usageLimit`, `perUserLimit`

Indexes:
- `{ code: 1 }` unique
- `{ isActive: 1, expiryDate: 1 }`

## 17) `notifications`
User notifications.

Fields:
- `userId`
- `type` enum: security, marketing, order, system
- `title`, `body`
- `data` object
- `readAt` date|null

Indexes:
- `{ userId: 1, readAt: 1 }`

## 18) `warehouses`, `shipments`
- `warehouses`: inventory locations
- `shipments`: labelId, courier, trackingNo, status timeline

Indexes:
- `shipments` `{ trackingNo: 1 }` unique

## 19) `rewardpoints`, `referrals`, `wallet_transactions`
(For later modules) keep separate ledgers to avoid recomputation.

---

## Relationship summary
- `users (1) -> sellers (0/1)`
- `users (1) -> otps (many)`
- `users (1) -> sessions (many)`
- `sellers (1) -> products (many)`
- `products (1) -> reviews (many)`
- `users (1) -> wishlist (1)`
- `users (1) -> cart (1)`
- `users (1) -> orders (many)`
- `orders (1) -> transactions (many)`
- `orders (1) -> returns (many)`

</content>
