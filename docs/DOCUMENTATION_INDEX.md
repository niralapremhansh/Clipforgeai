# StepLux Documentation Index

This index maps the StepLux documentation set and adapts the pasted marketplace documentation brief to the files that actually exist in this repository.

## Start Here

1. `../README.md`
   - Main project overview.
   - Quick start for local and Docker development.
   - Tech stack, commands, API surface, test accounts, and deployment notes.

2. `../PROJECT_GUIDE_ENTERPRISE.md`
   - Guided walkthrough of the enterprise marketplace version.
   - Testing credentials and feature shortcuts.
   - AI, seller, admin, and checkout feature notes.

3. `FOLDER_STRUCTURE_ENTERPRISE.md`
   - Canonical enterprise folder layout.
   - Backend, frontend, shared, infrastructure, and worker boundaries.
   - Module organization rules.

## Architecture And Foundation

| File | Purpose | Use When |
| --- | --- | --- |
| `ARCHITECTURE_SYSTEM.md` | High-level StepLux system architecture and service boundaries. | Understanding the target production architecture. |
| `MODULE_01_PROJECT_FOUNDATION.md` | Monorepo, scripts, Docker, CI, env, and foundation setup. | Verifying the workspace baseline or onboarding to Module 1. |
| `MODULE_01_ARCHITECTURE_AUTH_USER.md` | Auth, OTP, sessions, users, sellers, products, and orders architecture. | Working on identity, user management, or early backend contracts. |
| `MODULE_02_AUTH_OTP_USER_MODULE.md` | Auth API details, request/response contracts, and acceptance criteria. | Implementing or testing authentication flows. |
| `MONGODB_SCHEMA_FLIPKART_LEVEL.md` | MongoDB schema blueprint for production marketplace data. | Designing collections, indexes, and relationships. |

## Existing Root Guides

| File | Purpose |
| --- | --- |
| `../PROJECT_GUIDE.md` | Original project guide for the base footwear store. |
| `../PROJECT_GUIDE_ENTERPRISE.md` | Enterprise version guide with setup, accounts, and feature notes. |

## Reading Paths

### Local Development

1. Read `../README.md`.
2. Copy env files and run the quick-start commands.
3. Check `MODULE_01_PROJECT_FOUNDATION.md` for workspace expectations.
4. Use `FOLDER_STRUCTURE_ENTERPRISE.md` when adding files.

### Backend Feature Work

1. Start with `FOLDER_STRUCTURE_ENTERPRISE.md`.
2. Review `MODULE_01_ARCHITECTURE_AUTH_USER.md` for service boundaries.
3. Read `MODULE_02_AUTH_OTP_USER_MODULE.md` for auth API contracts.
4. Check `MONGODB_SCHEMA_FLIPKART_LEVEL.md` before changing data shapes.

### Frontend Feature Work

1. Start with `../README.md` and `../PROJECT_GUIDE_ENTERPRISE.md`.
2. Review `FOLDER_STRUCTURE_ENTERPRISE.md` for App Router, component, store, and lib placement.
3. Confirm API contracts in module docs before wiring services or React Query calls.

### Deployment

1. Read `../README.md` deployment notes.
2. Review `.env.example`, `render.yaml`, `vercel.json`, and `docker-compose.yml`.
3. Run build, lint, and typecheck commands before shipping.

### Database Design

1. Read `MONGODB_SCHEMA_FLIPKART_LEVEL.md`.
2. Cross-check the current mock repositories in `backend/src/models`.
3. Add migration notes to the module doc whenever a JSON-backed model moves to MongoDB.

## Documentation Coverage

| Topic | Current Coverage |
| --- | --- |
| Quick start | `../README.md` |
| Enterprise project guide | `../PROJECT_GUIDE_ENTERPRISE.md` |
| Folder structure | `FOLDER_STRUCTURE_ENTERPRISE.md` |
| System architecture | `ARCHITECTURE_SYSTEM.md` |
| Project foundation | `MODULE_01_PROJECT_FOUNDATION.md` |
| Auth and user architecture | `MODULE_01_ARCHITECTURE_AUTH_USER.md` |
| Auth API contracts | `MODULE_02_AUTH_OTP_USER_MODULE.md` |
| MongoDB schema | `MONGODB_SCHEMA_FLIPKART_LEVEL.md` |

## Planned Documentation Gaps

The pasted documentation brief references a wider production documentation suite. The following files are useful future additions, but they are not yet present as standalone docs in this repository:

- `API_DOCUMENTATION.md` - complete REST API reference for every module.
- `SETUP_GUIDE.md` - expanded environment setup and troubleshooting.
- `DEPLOYMENT_GUIDE.md` - platform-specific production deployment.
- `SECURITY_GUIDE.md` - security checklist and threat model.
- `TESTING_GUIDE.md` - unit, integration, and end-to-end testing strategy.
- `FRONTEND_AUTH_MODULE.md` - frontend auth flow and component guide.
- `AUTHENTICATION_MODULE.md` - backend auth implementation guide, separated from module contracts.

Until those files exist, use the README, module docs, source routes, and controllers as the source of truth.

## Maintenance Rules

- Keep docs aligned with actual package versions and route paths.
- Prefer StepLux naming in user-facing docs; use "Flipkart-style" only as a marketplace scale reference.
- Mark future capabilities as roadmap or blueprint items when implementation is not complete.
- Keep examples copy-pasteable for PowerShell because this workspace is Windows-based.
- Add acceptance criteria when documenting a new module.

## Current Status

Documentation state: StepLux enterprise foundation documented.

Last updated: June 18, 2026.
