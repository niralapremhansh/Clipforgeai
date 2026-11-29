import dotenv from "dotenv";

dotenv.config();

const requiredInProduction = [
  "MONGO_URI",
  "REDIS_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "FRONTEND_URL",
] as const;

export type AppEnvironment = "development" | "test" | "production";

export const env = {
  nodeEnv: (process.env.NODE_ENV || "development") as AppEnvironment,
  appName: process.env.APP_NAME || "StepLux Marketplace",
  port: Number(process.env.PORT || 5000),
  apiPrefix: process.env.API_PREFIX || "/api",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3000",
  backendUrl: process.env.BACKEND_URL || "http://localhost:5000",
  logLevel: process.env.LOG_LEVEL || "info",
  mongoUri: process.env.MONGO_URI || "",
  mongoDbName: process.env.MONGO_DB_NAME || "steplux_marketplace",
  redisUrl: process.env.REDIS_URL || "",
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || "dev-access-secret",
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || "dev-refresh-secret",
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
  corsOrigin: process.env.CORS_ORIGIN || process.env.FRONTEND_URL || "http://localhost:3000",
};

export function assertRequiredEnv(): void {
  if (env.nodeEnv !== "production") {
    return;
  }

  const missing = requiredInProduction.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(", ")}`);
  }
}
