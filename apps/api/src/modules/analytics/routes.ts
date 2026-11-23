import {
  ANALYTICS_ROUTES,
  AnalyticsOverviewQuerySchema,
} from "@coherence/contracts";
import { Hono } from "hono";
import type { AppEnv } from "../../config/env.js";
import type { AppDatabase } from "../../db/client.js";
import type { AppBindings } from "../../shared/context.js";
import { createRequireAuthFromDb, getAuthUser } from "../auth/middleware.js";
import { DrizzleAnalyticsRepository } from "./repository.js";
import { DefaultAnalyticsService } from "./service.js";

export interface AnalyticsRoutesDeps {
  db: AppDatabase;
  env: AppEnv;
}

export function createAnalyticsRoutes(
  deps: AnalyticsRoutesDeps,
): Hono<AppBindings> {
  const router = new Hono<AppBindings>();
  const requireAuth = createRequireAuthFromDb(deps.db);
  const repository = new DrizzleAnalyticsRepository(deps.db);
  const service = new DefaultAnalyticsService(repository);

  router.get(ANALYTICS_ROUTES.okrProgress, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const data = await service.getOkrProgress(user.id);
    return c.json(data, 200);
  });

  router.get(ANALYTICS_ROUTES.trends, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const data = await service.getTrends(user.id);
    return c.json(data, 200);
  });

  router.get(ANALYTICS_ROUTES.overview, requireAuth, async (c) => {
    const user = getAuthUser(c);
    const rawRefDate = c.req.query("refDate");
    const parsedQuery = AnalyticsOverviewQuerySchema.parse(
      rawRefDate === undefined ? {} : { refDate: rawRefDate },
    );
    const data =
      parsedQuery.refDate !== undefined
        ? await service.getOverview(user.id, parsedQuery.refDate)
        : await service.getOverview(user.id);
    return c.json(data, 200);
  });

  return router;
}
