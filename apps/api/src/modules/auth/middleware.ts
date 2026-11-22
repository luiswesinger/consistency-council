import type { MiddlewareHandler } from "hono";
import { type AppBindings, notImplemented } from "../../shared/context.js";

export const requireAuth: MiddlewareHandler<AppBindings> = async (c) => {
  return notImplemented(c, "middleware:requireAuth");
};

export const requireAdmin: MiddlewareHandler<AppBindings> = async (c) => {
  return notImplemented(c, "middleware:requireAdmin");
};
