// Fail fast at startup on bad config rather than mid-request.
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url().default("redis://localhost:6379"),
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  // Frontend origin, used to build invite links.
  WEB_URL: z.url().default("http://localhost:3000"),
  // Which proxies may tell us the client's real IP (X-Forwarded-For), for rate limits.
  // "loopback" trusts the Next.js dev proxy on this machine; behind a cloud load balancer use 1.
  TRUST_PROXY: z
    .string()
    .default("loopback")
    .transform((v) => (v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? Number(v) : v)),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables in apps/server/.env:");
  for (const issue of parsed.error.issues) {
    console.error(`   ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

// Use this instead of process.env: it's validated and typed.
export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
