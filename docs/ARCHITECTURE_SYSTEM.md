# StepLux — Complete System Architecture (Flipkart-level)

> Build status: **Build-only (no runtime verification)** due to local port/listener inconsistencies.

---

## 1) High-level architecture

```mermaid
flowchart LR
  U[Users (Web/Mobile)] --> CDN[Edge/CDN]
  CDN --> FE[Next.js 15 App (SSR/CSR)]

  FE -->|REST/JSON| API[Backend API (Node/Express, TypeScript)]

  API --> AUTH[Auth Service (JWT + Refresh + OTP + 2FA)]
  API --> CATALOG[Catalog Service (Products/Categories/Brands/Search)]
  API --> CART[Cart Service]
  API --> ORDER[Order Service (Split by seller)]
  API --> PAY[Payments Service (Stripe/Razorpay/UPI/COD)]
  API --> LOGI[Logistics Service (labels, tracking, reverse logistics)]
  API --> REVIEWS[Reviews/Q&A Service]
  API --> MKT[MKT/Vendor Service (seller verification, KYC, GST, commission)]
  API --> ADMIN[Admin Service (RBAC, audit logs, moderation)]
  API --> AI[AI Service (reco, smart search, fraud signals, chatbot)]

  AUTH --> DB[(MongoDB Atlas)]
  CATALOG --> DB
  CART --> DB
  ORDER --> DB
  PAY --> DB
  LOGI --> DB
  REVIEWS --> DB
  MKT --> DB
  ADMIN --> DB
  AI --> DB

  API -. cached read/write .-> Redis[(Redis Cache)]
  API -. media .-> Cloudinary
  API -. email/sms .-> Notifier[Nodemailer + SMS + Push]
  API -. webhooks .-> PAY

  API --> MQ[Async Jobs (BullMQ/Redis)]
  MQ --> WORKER[Workers (settlement, notifications, analytics aggregation)]
```

---

## 2) Bounded contexts (services)

Even though this repo is monolithic initially, the code is structured as service-like modules:

- **Auth Service**: Customer/Seller/Admin/Super Admin auth, OTP, 2FA, refresh sessions, device/login tracking.
- **User Service**: Profiles, addresses, notifications, security/session management.
- **Catalog Service**: Products/variants/SKU, categories, brands, search (smart suggestions).
- **Order Service**: Multi-seller split orders, cancellations, returns/exchanges, refunds.
- **Payment Service**: Integrations (Stripe, Razorpay, UPI, COD), payment state machine.
- **Seller/Vendor Service**: KYC/GST verification, seller status, commission and settlement.
- **Logistics Service**: Shipping labels, tracking, reverse logistics and pickup.
- **Reviews Service**: Verified purchases, photo/video reviews, moderation.
- **Marketing Service**: Coupons, flash/festival deals, cashback/rewards.
- **AI Service**: Recommendation engine, smart search, fraud detection signals.
- **Admin Service**: RBAC, auditing, moderation workflows.

---

## 3) Data flow (critical paths)

### A) Authentication
1. Register/Login → validate credentials.
2. If email not verified or 2FA enabled → generate OTP.
3. Verify OTP → activate account / complete 2FA.
4. Issue **accessToken (short TTL)** + **refreshToken (long TTL)**.
5. Refresh uses **rotating sessions** (revocation + rotation).
6. Logout revokes a single refresh session; logout-all revokes all.

### B) Checkout (multi-vendor)
1. Cart checkout produces **line items grouped by sellerId**.
2. Create order “header” + seller “sub-orders” (split payments/shipments).
3. Payment provider webhook confirms payment.
4. Logistics generates labels and tracks status.
5. Returns/exchanges trigger reverse logistics.

---

## 4) Consistency & scalability strategy

- **Read-heavy caching**: Redis caches search results, product details, category pages.
- **Write decoupling**: background workers for notifications, analytics, settlement calculations.
- **Idempotency**: payment + webhook handlers are idempotent (store provider event IDs).
- **Rate limiting**: aggressive protection for auth endpoints.
- **Audit logging**: every admin action writes immutable audit logs.

---

## 5) Security model (minimum production baseline)

- Password hashing: bcrypt/argon2.
- JWT: signed with strong secret, access TTL ~ 15m.
- Refresh: hashed token/session storage, rotation.
- OTP: stored hashed, purpose-scoped, expiry + consumption enforced.
- Secure cookies (where applicable), CSRF protection for browser sessions.
- Input validation + output encoding; Helmet.
- RBAC: admin/super-admin/seller/customer permission boundaries.

