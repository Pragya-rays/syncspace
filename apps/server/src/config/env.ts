// Loads .env and checks every setting the server needs, ONCE, at startup.
// If something is missing or wrong, the server refuses to start with a clear
// message, instead of crashing later in the middle of a request.
import "dotenv/config"; // reads apps/server/.env into process.env
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  // Env values are always text; z.coerce.number() turns "4000" into 4000.
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  // Secret used to sign access tokens. Anyone who knows it can forge a login,
  // so it must be long, random, and never committed to Git.
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  // Where the frontend runs. Used to build links that point at it (invite links).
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

// Use env.PORT etc. everywhere instead of process.env.PORT:
// these values are validated and correctly typed (PORT is a number here).
export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
