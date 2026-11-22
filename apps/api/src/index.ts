import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createDbClient, runMigrations } from "./db/client.js";

const env = loadEnv();
const { sqlite, db } = createDbClient(env.DATABASE_PATH);
runMigrations(db);

const app = createApp({ db, sqlite, env });

const server = serve(
  {
    fetch: app.fetch,
    port: env.PORT,
  },
  (info) => {
    console.info(
      `[coherence-api] listening on http://0.0.0.0:${info.port} (env=${env.NODE_ENV})`,
    );
  },
);

function shutdown(signal: string): void {
  console.info(`[coherence-api] received ${signal}, shutting down...`);
  server.close(() => {
    sqlite.close();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
