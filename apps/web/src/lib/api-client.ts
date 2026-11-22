import {
  type ApiErrorCode,
  ApiErrorResponseSchema,
} from "@coherence/contracts";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly details?: unknown;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<TResponse>(
  path: string,
  init: RequestInit = {},
): Promise<TResponse> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers,
  });

  const text = await res.text();
  const rawJson: unknown = text ? JSON.parse(text) : undefined;

  if (!res.ok) {
    const parsedErr = ApiErrorResponseSchema.safeParse(rawJson);
    if (parsedErr.success) {
      throw new ApiClientError(
        res.status,
        parsedErr.data.error.code,
        parsedErr.data.error.message,
        parsedErr.data.error.details,
      );
    }
    throw new ApiClientError(
      res.status,
      "INTERNAL_ERROR",
      `Request failed with status ${res.status}`,
    );
  }

  return rawJson as TResponse;
}
