import { z } from "zod";

const EnvBooleanSchema = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((val) => val === true || val === "true" || val === "1");

export const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_ORIGIN: z.string().url().default("http://localhost:5173"),
  DATABASE_PATH: z.string().min(1).default("./data/coherence.db"),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  COOKIE_SECURE: EnvBooleanSchema.default(false),
  TRUST_PROXY: EnvBooleanSchema.default(false),
  STATIC_DIR: z.string().optional(),
  APP_VERSION: z.string().default("0.1.0"),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(
  source: Record<string, string | undefined> = process.env,
): AppEnv {
  return EnvSchema.parse(source);
}
