import type { NextFunction, Request, Response } from "express";

function defaultErrorCode(statusCode: number): string {
  if (statusCode === 400) return "VALIDATION_ERROR";
  if (statusCode === 401) return "AUTH_UNAUTHORIZED";
  if (statusCode === 403) return "AUTH_FORBIDDEN";
  if (statusCode === 404) return "RESOURCE_NOT_FOUND";
  if (statusCode === 409) return "RESOURCE_CONFLICT";
  if (statusCode === 429) return "RATE_LIMIT_EXCEEDED";
  return "INTERNAL_ERROR";
}

export function buildErrorBody(
  statusCode: number,
  message: string,
  code = defaultErrorCode(statusCode),
  details: Record<string, unknown> = {}
) {
  return {
    message,
    error: {
      code,
      message,
      details,
    },
  };
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code?: string,
  details?: Record<string, unknown>
) {
  return res.status(statusCode).json(buildErrorBody(statusCode, message, code, details));
}

export function errorEnvelopeMiddleware(_req: Request, res: Response, next: NextFunction) {
  const originalJson = res.json.bind(res);

  res.json = ((body?: unknown) => {
    if (
      res.statusCode >= 400 &&
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      !("error" in body)
    ) {
      const originalBody = body as Record<string, unknown>;
      const message =
        typeof originalBody.message === "string" ? originalBody.message : "Request failed.";
      const code =
        typeof originalBody.code === "string" ? originalBody.code : defaultErrorCode(res.statusCode);
      const details = { ...originalBody };
      delete details.message;
      delete details.code;

      return originalJson(buildErrorBody(res.statusCode, message, code, details));
    }

    return originalJson(body);
  }) as Response["json"];

  next();
}
