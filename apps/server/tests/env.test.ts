import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// config/env.ts stops the process when the settings are wrong, so each case runs it in a
// separate Node process with exactly the variables given, and checks how that process ended.
function loadEnv(vars: Record<string, string>) {
  const result = spawnSync(process.execPath, ["--import", "tsx", "src/config/env.ts"], {
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot, // Windows needs it to start any process
      DOTENV_CONFIG_PATH: "no-such-file.env", // don't fill gaps from apps/server/.env
      ...vars,
    },
    encoding: "utf8",
  });
  return { exitCode: result.status, errors: result.stderr };
}

const production = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://u:p@db.internal:5432/app",
  REDIS_URL: "redis://cache.internal:6379",
  JWT_ACCESS_SECRET: "a-real-secret-that-is-long-enough-0123456789",
  WEB_URL: "https://syncspace.example.com",
  TRUST_PROXY: "1",
};

describe("production settings", () => {
  it("starts when everything is set", () => {
    expect(loadEnv(production)).toMatchObject({ exitCode: 0 });
  });

  it("refuses to start on laptop defaults", () => {
    const { REDIS_URL, WEB_URL, TRUST_PROXY, ...rest } = production;
    const { exitCode, errors } = loadEnv({
      ...rest,
      JWT_ACCESS_SECRET: "replace-me-with-a-long-random-string-of-at-least-32-chars",
    });
    expect(exitCode).toBe(1);
    expect(errors).toContain("REDIS_URL: must be set in production");
    expect(errors).toContain("WEB_URL: must be set in production");
    expect(errors).toContain("TRUST_PROXY: must be set in production");
    expect(errors).toContain("JWT_ACCESS_SECRET: is still the placeholder");
  });

  it("wants https for the site, except on localhost", () => {
    const plain = loadEnv({ ...production, WEB_URL: "http://syncspace.example.com" });
    expect(plain.exitCode).toBe(1);
    expect(plain.errors).toContain("WEB_URL: must be an https:// address in production");

    expect(loadEnv({ ...production, WEB_URL: "http://localhost:3200" })).toMatchObject({ exitCode: 0 });
  });

  it("keeps the defaults outside production", () => {
    const { DATABASE_URL, JWT_ACCESS_SECRET } = production;
    expect(loadEnv({ NODE_ENV: "development", DATABASE_URL, JWT_ACCESS_SECRET })).toMatchObject({ exitCode: 0 });
  });
});
