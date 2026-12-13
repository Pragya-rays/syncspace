// Fail fast at startup on bad config rather than mid-request.
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url().default("redis://localhost:6379"),
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  // Where emails go out, e.g. smtp://localhost:1025 (Mailpit) or a provider's
  // smtps://user:password@smtp.example.com:465. Unset: emails are printed in the worker's terminal.
  SMTP_URL: z.url().optional(),
  MAIL_FROM: z.string().default("SyncSpace <no-reply@syncspace.local>"),
  // Frontend origin, used to build invite links.
  WEB_URL: z.url().default("http://localhost:3000"),
  // Which proxies may tell us the client's real IP (X-Forwarded-For), for rate limits.
  // "loopback" trusts the Next.js dev proxy on this machine; behind a cloud load balancer use 1.
  TRUST_PROXY: z
    .string()
    .default("loopback")
    .transform((v) => (v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? Number(v) : v)),
})
  // The defaults above suit a laptop. In production a missing value would quietly fall back
  // to one of them (invite links to localhost, a placeholder secret), so refuse to start.
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    const problem = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    for (const key of ["REDIS_URL", "WEB_URL", "TRUST_PROXY"] as const) {
      if (!process.env[key]) problem(key, "must be set in production");
    }
    // localhost is allowed for trying the production build on your own machine
    // (docker-compose.prod.yml); browsers treat it as secure, so the Secure cookies still work.
    const web = new URL(env.WEB_URL);
    if (web.protocol !== "https:" && web.hostname !== "localhost") {
      problem("WEB_URL", "must be an https:// address in production");
    }
    if (env.JWT_ACCESS_SECRET.startsWith("replace-me")) {
      problem("JWT_ACCESS_SECRET", "is still the placeholder from .env.example");
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables (apps/server/.env, or the host's settings):");
  for (const issue of parsed.error.issues) {
    console.error(`   ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

// Use this instead of process.env: it's validated and typed.
export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
