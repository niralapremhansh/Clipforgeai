# Module 1 - Project Foundation

Module 1 establishes the production workspace used by the remaining marketplace modules.

## Delivered

- Monorepo workspace with `frontend/` and `backend/`.
- Lowercase `backend/` path for Linux deployment compatibility.
- Root scripts for development, build, lint, typecheck, formatting, tests, and Docker.
- Full `.env.example` covering frontend, backend, auth, OTP, SMTP, Cloudinary, payments, push notifications, logistics, and security settings.
- Docker Compose stack for frontend, backend, MongoDB, and Redis.
- Backend and frontend Dockerfiles.
- GitHub Actions CI for install, typecheck, lint, tests, build, and Compose smoke build.
- Vercel and Render deployment configs.
- ESLint, Prettier, Husky, lint-staged, `.editorconfig`, `.gitignore`, and Docker ignore files.
- Design system tokens for colors, typography, spacing, radii, and shadows.
- Backend shared foundations for roles, categories, environment parsing, errors, validation, logging, and pagination.

## Workspace Commands

```bash
npm run dev
npm run build
npm run typecheck
npm run lint
npm run format:check
npm run docker:up
```

## Notes

- Run `npm install` at the monorepo root, then in `backend/` and `frontend/`, after pulling this foundation so the lockfiles match the upgraded dependency manifests.
- Module 2 now includes executable backend auth repository coverage for OTP reuse, OTP expiry, and refresh-session revocation. Frontend `npm test` runs TypeScript validation.
