import type { ApiErrorCode, ApiErrorResponse } from "@coherence/contracts";
import type { ErrorHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ZodError } from "zod";
import type { AppBindings } from "./context.js";

export class AppError extends Error {
  public readonly status: ContentfulStatusCode;
  public readonly code: ApiErrorCode;
  public readonly details?: unknown;

  constructor(
    status: ContentfulStatusCode,
    code: ApiErrorCode,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function formatApiError(
  code: ApiErrorCode,
  message: string,
  details?: unknown,
): ApiErrorResponse {
  if (details !== undefined) {
    return { error: { code, message, details } };
  }
  return { error: { code, message } };
}

export const errorHandler: ErrorHandler<AppBindings> = (err, c) => {
  if (err instanceof AppError) {
    return c.json(
      formatApiError(err.code, err.message, err.details),
      err.status,
    );
  }

  if (err instanceof ZodError) {
    return c.json(
      formatApiError("VALIDATION_ERROR", "Invalid request payload", err.issues),
      422,
    );
  }

  return c.json(
    formatApiError("INTERNAL_ERROR", "An unexpected server error occurred."),
    500,
  );
};
