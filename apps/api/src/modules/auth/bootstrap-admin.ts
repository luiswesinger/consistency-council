import {
  LocaleSchema,
  PasswordSchema,
  UsernameSchema,
} from "@coherence/contracts";
import { z } from "zod";
import { loadEnv } from "../../config/env.js";
import { createDbClient, runMigrations } from "../../db/client.js";
import { generateEntityId, hashPassword } from "./crypto.js";
import { DrizzleAuthRepository } from "./repository.js";

function parseCliArgs(argv: readonly string[]): Record<string, string> {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (!flag?.startsWith("--")) continue;
    const key = flag.slice(2);
    const value = argv[i + 1];
    if (value && !value.startsWith("--")) {
      args[key] = value;
      i += 1;
    }
  }
  return args;
}

async function main(): Promise<void> {
  const cli = parseCliArgs(process.argv.slice(2));
  const rawUsername = cli.username ?? process.env.ADMIN_USERNAME;
  const rawDisplayName = cli["display-name"] ?? process.env.ADMIN_DISPLAY_NAME;
  const rawPassword = cli.password ?? process.env.ADMIN_PASSWORD;
  const rawEmail = cli.email ?? process.env.ADMIN_EMAIL;
  const rawLocale = cli.locale ?? process.env.ADMIN_LOCALE ?? "en";

  const username = UsernameSchema.parse(rawUsername);
  const displayName = z.string().trim().min(2).max(60).parse(rawDisplayName);
  const password = PasswordSchema.parse(rawPassword);
  const email = rawEmail
    ? z.email().trim().toLowerCase().parse(rawEmail)
    : null;
  const locale = LocaleSchema.parse(rawLocale);

  const env = loadEnv();
  const { sqlite, db } = createDbClient(env.DATABASE_PATH);

  try {
    runMigrations(db);
    const repo = new DrizzleAuthRepository(db);
    const existing = await repo.findUserByUsername(username);
    if (existing) {
      throw new Error(`User '${username}' already exists.`);
    }

    const passwordHash = await hashPassword(password);
    const admin = await repo.createBootstrapAdmin({
      id: generateEntityId(),
      username,
      email,
      displayName,
      passwordHash,
      role: "admin",
      timezone: "Europe/Berlin",
      locale,
    });

    console.info(
      `[bootstrap-admin] Created admin account '${admin.username}' (id=${admin.id}).`,
    );
  } finally {
    sqlite.close();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : "Bootstrap failed.";
  console.error(`[bootstrap-admin] Error: ${message}`);
  process.exit(1);
});
