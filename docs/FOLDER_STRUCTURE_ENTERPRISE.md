# StepLux Enterprise Folder Structure

This document is the canonical folder structure blueprint for the StepLux multi-vendor footwear marketplace. It keeps the current app organized like a production marketplace while still allowing local mock-mode development.

## Repository Layout

```text
beginner-footwear-ecommerce/
  backend/
    src/
      app.ts                         # Optional future Express app factory
      server.ts                      # Current API bootstrap, routes, seeding, listener
      config/
        env.ts                       # Environment parsing and defaults
        db.ts                        # MongoDB, PostgreSQL, Redis connection manager
      controllers/
        authController.ts
        productController.ts
        orderController.ts
        sellerController.ts
        adminController.ts
        userController.ts
      routes/
        authRoutes.ts
        productRoutes.ts
        orderRoutes.ts
        sellerRoutes.ts
        adminRoutes.ts
        userRoutes.ts
      middleware/
        authMiddleware.ts
      models/
        authModel.ts
        userModel.ts
        sellerModel.ts
        productModel.ts
        orderModel.ts
        miscModel.ts
      utils/
        helpers.ts
      modules/
        auth/
          controllers/
          routes/
          services/
          repositories/
          schemas/
          middlewares/
          utils/
        users/
        catalog/
        cart/
        orders/
        payments/
        logistics/
        reviews/
        sellers/
        admin/
        marketing/
        analytics/
        ai/
      shared/
        constants/
        errors/
        logger/
        validators/
        types/
        security/
        pagination/
      infrastructure/
        cache/
        queues/
        webhook/
        storage/
      workers/
        .gitkeep or future worker files
      tests/
        unit/
        integration/
        e2e/
      scripts/
        seed.ts
    data/                            # Local JSON mock database files
    Dockerfile
    package.json
    tsconfig.json

  frontend/
    src/
      app/
        page.tsx                     # Customer marketplace home
        layout.tsx
        globals.css
        products/
        cart/
        checkout/
        seller/
        admin/
        (marketing)/
        (customer)/
        (seller)/
        (admin)/
      components/
        ui/
        layout/
        forms/
        product/
      context/
        StateContext.tsx
      lib/
        api/
        auth/
        analytics/
        hooks/
      store/
        slices/
        api/
      styles/
    public/
    Dockerfile
    package.json
    tailwind.config.js
    next.config.mjs

  docs/
    DOCUMENTATION_INDEX.md
    FOLDER_STRUCTURE_ENTERPRISE.md
    ARCHITECTURE_SYSTEM.md
    MONGODB_SCHEMA_FLIPKART_LEVEL.md
    MODULE_01_PROJECT_FOUNDATION.md
    MODULE_01_ARCHITECTURE_AUTH_USER.md
    MODULE_02_AUTH_OTP_USER_MODULE.md

  .github/
  .husky/
  docker-compose.yml
  render.yaml
  vercel.json
  package.json
  .env.example
```

## Backend Organization Rules

### Current compatibility layer

The current backend still has top-level `controllers`, `routes`, `models`, `middleware`, and `utils` folders because the application already boots from those paths. Keep them stable until each domain is migrated into `src/modules/<module>`.

Use this layer for small fixes to existing routes:

- `controllers/*`: Express request and response handling.
- `routes/*`: HTTP path wiring only.
- `models/*`: current JSON-backed repositories and Mongoose migration shapes.
- `middleware/*`: request middleware such as auth and role checks.
- `utils/*`: reusable helpers for OTPs, invoices, and AI-style helpers.

### Enterprise module layer

New substantial backend work should prefer `src/modules/<name>/` with this shape:

```text
modules/<name>/
  controllers/
  routes/
  services/
  repositories/
  schemas/
  middlewares/
  utils/
```

Responsibilities:

- `controllers`: HTTP request/response only. No business rules.
- `services`: business workflows, orchestration, and transaction boundaries.
- `repositories`: persistence, query construction, and data mapping.
- `schemas`: Zod validators, Mongoose schemas, DTOs, and TypeScript types.
- `routes`: Express router composition and middleware wiring.
- `middlewares`: module-specific auth, validation, or rate-limit middleware.
- `utils`: helpers private to the module.

### Shared backend layer

Use `src/shared` for cross-module primitives:

- `shared/constants`: stable enums and constants.
- `shared/errors`: typed error classes with stable error codes.
- `shared/logger`: structured logs with request IDs.
- `shared/security`: JWT, token hashing, OTP hashing, and security helpers.
- `shared/validators`: reusable Zod/Joi validators.
- `shared/pagination`: paging, sorting, filtering contracts.
- `shared/types`: cross-module TypeScript types.

### Infrastructure layer

Use `src/infrastructure` for adapters and external systems:

- `cache`: Redis client and cache helpers.
- `queues`: BullMQ or Redis queue setup.
- `webhook`: payment and logistics webhook infrastructure.
- `storage`: Cloudinary or object storage adapters.

### Worker layer

Use `src/workers` for async jobs:

- `notifications.worker.ts`: email, SMS, push, and in-app notification work.
- `settlement.worker.ts`: seller payout, commission, and ledger jobs.
- `analytics.worker.ts`: sales, search, and dashboard aggregation.

## Frontend Organization Rules

### App Router

Use `src/app` for route-level screens and layouts:

- `(marketing)`: public landing and campaign pages.
- `(customer)`: customer account, marketplace, cart, checkout, orders.
- `(seller)`: seller dashboard, products, orders, payouts, coupons.
- `(admin)`: admin dashboard, moderation, users, sellers, analytics.

The current app keeps concrete routes like `products`, `cart`, `checkout`, `seller`, and `admin`. Route groups can be added as the UI expands.

### Components

Use `src/components` for reusable UI:

- `ui`: buttons, inputs, modals, tabs, menus, badges, tables.
- `layout`: headers, sidebars, footers, shells.
- `forms`: reusable form primitives and field groups.
- `product`: product cards, media galleries, variant selectors, rating blocks.

### Lib and state

- `lib/api`: API clients and request helpers.
- `lib/auth`: token/session helpers and auth guards.
- `lib/analytics`: tracking helpers and event schemas.
- `lib/hooks`: shared React hooks.
- `store/slices`: Redux Toolkit slices.
- `store/api`: RTK Query or API state modules.
- `context`: existing app-level contexts for session, cart, wishlist, and compare.

## Naming Conventions

- Backend files: `camelCase.ts` for existing files; module classes can use `PascalCase.ts` only if the surrounding module already does.
- React components: `PascalCase.tsx`.
- Hooks: `useSomething.ts`.
- Route folders: lowercase kebab-case when adding new Next.js routes.
- API route paths: plural nouns for resources, action suffixes only for workflow actions such as `/logout-all`.

## Production Build Requirements

Before a module is considered complete, it should include:

- Route contract documentation.
- Validation schemas for every write endpoint.
- Unit tests for services and utilities.
- Integration tests for critical API routes.
- Role and authorization acceptance criteria.
- Audit-log entries for sensitive admin or seller operations.
- OpenAPI/Swagger coverage when the API documentation module is added.

## Development Principles

- Keep controllers thin and services testable.
- Keep persistence behind repositories so JSON mock mode and MongoDB can coexist during migration.
- Avoid putting module-specific helpers in `shared`.
- Keep frontend API calls in `lib/api` rather than embedding fetch logic in components.
- Add docs updates in the same change as new public routes, data models, or role behavior.
