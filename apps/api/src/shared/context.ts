import type { ApiErrorResponse, AuthUser } from "@coherence/contracts";
import type { Context } from "hono";

export type AppBindings = {
  Variables: {
    authUser: AuthUser | undefined;
    requestId: string;
  };
};

export type AppContext = Context<AppBindings>;

export function notImplemented(c: AppContext, routeLabel: string): Response {
  const payload: ApiErrorResponse = {
    error: {
      code: "NOT_IMPLEMENTED",
      message: `Route '${routeLabel}' is reserved by contract and awaits module implementation.`,
    },
  };
  return c.json(payload, 501);
}
