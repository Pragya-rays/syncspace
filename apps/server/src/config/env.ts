// Fail fast at startup on bad config rather than mid-request.
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  // Frontend origin, used to build invite links.
  WEB_URL: z.url().default("http://localhost:3000"),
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
