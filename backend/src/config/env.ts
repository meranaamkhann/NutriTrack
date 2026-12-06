import "dotenv/config";
import { z } from "zod";

const PLACEHOLDER_SECRET = /replace-this|test_only|changeme|change-me|example|secret123/i;

const schema = z
  .object({
    // Secure by default: forgetting to set NODE_ENV must never switch on the
    // development shortcuts (tokens returned in API responses, emails printed
    // to the console). Local development sets NODE_ENV=development in .env.
    NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
    // Leave blank for a host-only cookie (the safest default). Set it only if
    // the API and the app live on different subdomains of the same site.
    // Where the browser sees the auth routes. The app reaches the API under
    // /api (Vite proxy in development, nginx in production), so the refresh
    // cookie must be scoped to /api/auth or the browser will never send it
    // back. Use /auth if the API is served with no prefix.
    COOKIE_PATH: z.string().startsWith("/").default("/api/auth"),
    COOKIE_DOMAIN: z.string().optional().default(""),
    CORS_ORIGIN: z.string().min(1),
    // Number of reverse proxies in front of the API (0 = none). Wrong values
    // let clients spoof their IP and dodge IP-based rate limits.
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    EXPORT_STORAGE_DIR: z.string().default("./storage/exports"),
    EXPORT_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
    AI_DAILY_REQUEST_LIMIT_PER_USER: z.coerce.number().int().positive().default(30),
    AI_MODEL: z.string().min(1).default("claude-haiku-4-5-20251001"),
    RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_REGISTER_MAX: z.coerce.number().int().positive().default(5),
    RATE_LIMIT_PASSWORD_RESET_MAX: z.coerce.number().int().positive().default(5),
    RATE_LIMIT_ACCOUNT_MAX: z.coerce.number().int().positive().default(10),
    SMTP_HOST: z.string().optional().default(""),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional().default(""),
    SMTP_PASSWORD: z.string().optional().default(""),
    SMTP_FROM: z.string().optional().default("NutriTrack <no-reply@nutritrack.local>"),
    APP_BASE_URL: z.string().default("http://localhost:5173"),
    ANTHROPIC_API_KEY: z.string().optional().default(""),
    // Optional error tracking. Leave blank to disable.
    SENTRY_DSN: z.string().optional().default(""),
    REDIS_URL: z.string().optional().default(""),
    // The password library rejects anything lower (memory >= 8 KiB, time >= 2), so
    // refuse to start rather than fail on the first sign-up.
    ARGON2_MEMORY_COST_KB: z.coerce.number().int().min(8).default(19456),
    ARGON2_TIME_COST: z.coerce.number().int().min(2).default(2)
  })
  .superRefine((cfg, ctx) => {
    if (cfg.NODE_ENV !== "production") return;
    // Refuse to boot a production server that is obviously misconfigured,
    // rather than discovering it when the first user can't verify their email.
    if (PLACEHOLDER_SECRET.test(cfg.JWT_ACCESS_SECRET)) {
      ctx.addIssue({ code: "custom", path: ["JWT_ACCESS_SECRET"], message: "Looks like a placeholder. Generate one with: openssl rand -hex 32" });
    }
    if (!cfg.SMTP_HOST || !cfg.SMTP_USER || !cfg.SMTP_PASSWORD) {
      ctx.addIssue({ code: "custom", path: ["SMTP_HOST"], message: "SMTP_HOST, SMTP_USER and SMTP_PASSWORD are required in production" });
    }
    if (cfg.CORS_ORIGIN.split(",").some((o) => o.trim() === "*")) {
      ctx.addIssue({ code: "custom", path: ["CORS_ORIGIN"], message: "Wildcard origins can't be combined with credentials" });
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
// Development conveniences (tokens in responses, emails printed to the console).
export const isDevLike = env.NODE_ENV === "development" || env.NODE_ENV === "test";
