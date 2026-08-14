import "dotenv/config";
import { z } from "zod";

const boolean_from_string = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const env_schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(8888),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must contain at least 32 characters"),
  ACCESS_TOKEN_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, "Use a duration like 30m, 12h, or 1d")
    .default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  MAX_ACTIVE_SESSIONS: z.coerce.number().int().min(1).max(100).default(10),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  ALLOW_PUBLIC_REGISTRATION: boolean_from_string.default("true"),
  ENABLE_API_DOCS: boolean_from_string.default("true"),
  COOKIE_SECURE: boolean_from_string.default("false"),
  TRUST_PROXY: z.coerce.number().int().min(0).max(2).default(0),
  CORS_ORIGINS: z.string().default("http://localhost:8888"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
});

const parsed_env = env_schema.safeParse(process.env);

if (!parsed_env.success) {
  console.error("Invalid environment variables:");
  console.error(z.prettifyError(parsed_env.error));
  process.exit(1);
}

export const env = {
  ...parsed_env.data,
  CORS_ORIGINS: parsed_env.data.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
