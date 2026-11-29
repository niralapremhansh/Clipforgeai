import type { NextFunction, Request, Response } from "express";

type ValidatorResult = {
  success: boolean;
  error?: unknown;
};

type RequestValidator = {
  safeParse: (value: unknown) => ValidatorResult;
};

export function validateBody(schema: RequestValidator) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: result.error,
      });
    }

    return next();
  };
}
