import { defineConfig, devices } from "@playwright/test";
import { randomBytes } from "node:crypto";

// End-to-end tests: a real browser, the real frontend, the real backend and a
// real Postgres database. Set E2E_DATABASE_URL to a database you don't mind
// being filled with test accounts (never your live one).
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://nutritrack:nutritrack@localhost:5432/nutritrack_e2e";
const backendEnv = {
  NODE_ENV: "development",
  PORT: "4000",
  DATABASE_URL,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET ?? randomBytes(32).toString("hex"),
  CORS_ORIGIN: "http://localhost:5173",
  APP_BASE_URL: "http://localhost:5173",
  COOKIE_PATH: "/api/auth",
  LOG_LEVEL: "error",
  RATE_LIMIT_LOGIN_MAX: "1000",
  RATE_LIMIT_REGISTER_MAX: "1000",
  ARGON2_MEMORY_COST_KB: "4096",
  ARGON2_TIME_COST: "2"
};
Object.assign(process.env, { E2E_BACKEND_ENV: JSON.stringify(backendEnv) });

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {}
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {} } }
  ],
  webServer: [
    {
      command: "node dist/server.js",
      cwd: "../backend",
      env: backendEnv,
      url: "http://localhost:4000/ready",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000
    },
    {
      command: "npx vite --port 5173",
      cwd: "../frontend",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000
    }
  ]
});
