# StepLux — Module 02: Authentication, OTP Verification, User Management (Build-only blueprint)

> This module extends the existing Module 01 skeleton into a complete, production-ready contract.
> Repo note: current backend has working logic for OTP purpose handling, refresh rotation, logout-all, and 2FA enabling.

## 0) API base
- `POST /api/auth/*`
- `GET/PATCH/POST/DELETE /api/users/*`
- Compatibility alias: `/api/user/*`

All auth endpoints are JSON.

## 1) Error model (recommended)
Every endpoint should return:
```json
{
  "error": {
    "code": "AUTH_INVALID_OTP",
    "message": "Invalid or expired OTP.",
    "details": { }
  }
}
```

Suggested HTTP mapping:
- 400: validation errors (e.g., missing fields)
- 401: missing/invalid access token
- 403: forbidden (role)
- 404: resource not found (user/session)
- 409: conflict (already exists, token reuse)
- 429: rate limit exceeded

## 2) POST `/api/auth/register`
**Purpose**: customer or seller registration + email OTP.

Request:
```json
{
  "name": "Jane Doe",
  "email": "jane@gmail.com",
  "password": "user123",
  "role": "customer", 
  "referralCode": "SLABCD" 
}
```

Response 201:
```json
{
  "message": "Registration successful. Please verify the OTP sent to your email.",
  "userId": "...",
  "email": "jane@gmail.com",
  "requiresVerification": true
}
```

Notes:
- server issues OTP with purpose `email_verification`.

## 3) POST `/api/auth/login`
**Purpose**: password login.

Request:
```json
{ "email": "jane@gmail.com", "password": "user123" }
```

Response codes:
- 200: success → returns tokens
- 403: requires verification → sends OTP
- 202: requires 2FA → sends 2FA OTP

200 Response body:
```json
{
  "message": "Login successful.",
  "token": "<access>",
  "accessToken": "<access>",
  "refreshToken": "<refresh>",
  "sessionId": "sess_...",
  "user": { "id":"...", "email":"...", "role":"customer" }
}
```

## 4) POST `/api/auth/verify-otp`
**Purpose**: verify email OTP.

Request:
```json
{ "email": "jane@gmail.com", "otp": "123456" }
```

Response:
- 200: account activated + returns tokens
- 400: invalid/expired OTP
- 404: user not found

## 5) POST `/api/auth/resend-otp`
**Purpose**: resend OTP for a purpose.

Current repo behavior: `/send-otp` and `/resend-otp` both call `AuthController.sendOTP`.

Recommended request:
```json
{ "email": "jane@gmail.com", "purpose": "email_verification" }
```

## 6) POST `/api/auth/forgot-password`
Request:
```json
{ "email": "jane@gmail.com" }
```
Response:
- 200: OTP sent for `password_reset`
- 404: user not found

## 7) POST `/api/auth/reset-password`
Request:
```json
{ "email": "jane@gmail.com", "otp": "123456", "newPassword": "newPass123" }
```
Response 200:
- 200: password updated + sessions revoked

## 8) POST `/api/auth/verify-2fa`
Request:
```json
{ "email": "jane@gmail.com", "otp": "123456" }
```
Response:
- 200: returns token pair

## 9) PATCH `/api/auth/2fa`
**Purpose**: enable/disable email OTP 2FA.

Request:
```json
{ "enabled": true }
```

Auth: `Authorization: Bearer <accessToken>`

Response 200:
```json
{ "twoFactorEnabled": true, "message": "Two-factor authentication enabled." }
```

## 10) POST `/api/auth/refresh`
**Purpose**: rotate refresh token and issue new access token.

Request:
```json
{ "refreshToken": "<refresh>" }
```

Response 200:
```json
{ "accessToken": "<new access>", "refreshToken": "<new refresh>", "sessionId": "..." }
```

Security requirements:
- refresh token rotation MUST revoke old refresh session
- refresh tokens should be stored hashed in `sessions` collection

## 11) POST `/api/auth/logout`
Request:
```json
{ "refreshToken": "<refresh>" }
```
Response:
- 200: session revoked

## 12) POST `/api/auth/logout-all`
Auth required.

Response 200:
```json
{ "message": "All sessions logged out.", "revoked": <count> }
```

## 13) POST `/api/auth/google`
Mock integration handoff.

Request:
```json
{ "email": "jane@gmail.com", "name": "Jane", "googleId": "g123", "imageUrl": "https://..." }
```

Response:
- 200: token pair

## 14) User Management APIs

### 14.1 GET `/api/users/me`
Auth required.

Response (safe):
```json
{ "id":"...", "name":"...", "email":"...", "role":"customer" }
```

### 14.2 PATCH `/api/users/me`
Auth required.

Request:
```json
{ "name": "Jane", "phone": "+91...", "profileImage": "https://..." }
```

### 14.3 Address CRUD
- `GET /api/users/addresses`
- `POST /api/users/addresses`
- `PUT /api/users/addresses/:addressId`
- `DELETE /api/users/addresses/:addressId`
- `PUT /api/users/addresses/:addressId/default`

> Current repo seeds addresses embedded in `users.addresses`. Later versions may split into `addresses` collection.

### 14.4 Notifications
- `GET /api/users/notifications`
- `PATCH /api/users/notifications/:notificationId/read`

### 14.5 Security
- `GET /api/users/security` (2FA enabled, login history, active sessions)
- `DELETE /api/users/security/sessions/:sessionId`

## 15) Device tracking & login history
Recommended to persist:
- `ipAddress`
- `userAgent`
- `deviceName`
- `success/failure`

Current repo already records `loginHistory` in `users`.

## 16) QA acceptance criteria (Module 02)
- OTP cannot be reused after consumption.
- OTP expiry is enforced.
- Rate limiting triggers on repeated bad OTP/password.
- Refresh rotation invalidates previous refresh tokens.
- Logout-all revokes all active refresh sessions.
- Enabling 2FA changes login flow.

</content>
