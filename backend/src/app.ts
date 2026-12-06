import express from "express";
import cookieParser from "cookie-parser";
import { sql } from "drizzle-orm";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger.js";
import { env } from "./config/env.js";
import { db } from "./db/client.js";
import { securityHeaders, corsMiddleware, requestId, noStore } from "./middleware/security.js";
import { generalApiLimiter } from "./middleware/rateLimit.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";

import { authRouter } from "./modules/auth/auth.routes.js";
import { profileRouter } from "./modules/profile/profile.routes.js";
import { foodsRouter } from "./modules/foods/foods.routes.js";
import { logsRouter } from "./modules/logs/logs.routes.js";
import { weightsRouter } from "./modules/weights/weights.routes.js";
import { recipesRouter } from "./modules/recipes/recipes.routes.js";
import { progressRouter } from "./modules/progress/progress.routes.js";
import { exportRouter } from "./modules/export/export.routes.js";
import { accountRouter } from "./modules/account/account.routes.js";
import { adminRouter } from "./modules/account/admin.routes.js";
import { diaryRouter } from "./modules/diary/diary.routes.js";
import { aiRouter } from "./modules/ai/ai.routes.js";
import { waterRouter } from "./modules/water/water.routes.js";

function redactUrl(url: string | undefined): string | undefined {
  return url?.replace(/([?&]token=)[^&]*/gi, "$1[redacted]");
}

export function buildApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      // Use the same id the client sees in the x-request-id header, so a
      // user-reported id can be found in the logs.
      genReqId: (_req, res) => String(res.getHeader("x-request-id")),
      serializers: {
        // Keep one-time tokens that can travel in a query string out of logs.
        req: (req: { url?: string; query?: Record<string, unknown> }) => ({
          ...req,
          url: redactUrl(req.url),
          query: req.query && "token" in req.query ? { ...req.query, token: "[redacted]" } : req.query
        }),
        // Response headers carry the refresh-token cookie; log the status only.
        res: (res: { statusCode?: number }) => ({ statusCode: res.statusCode })
      },
      autoLogging: { ignore: (req) => req.url === "/health" || req.url === "/ready" }
    })
  );
  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(noStore);
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  // Liveness and readiness are registered before the rate limiter so that a
  // load balancer probing them can never be throttled.
  app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
  app.get("/ready", async (_req, res) => {
    try {
      await db.execute(sql`select 1`);
      res.status(200).json({ status: "ready" });
    } catch (err) {
      logger.error({ err }, "readiness check failed");
      res.status(503).json({ status: "unavailable" });
    }
  });

  app.use(generalApiLimiter);

  app.use("/auth", authRouter);
  app.use("/users", profileRouter);
  app.use("/foods", foodsRouter);
  app.use("/logs", logsRouter);
  app.use("/diary", diaryRouter);
  app.use("/weights", weightsRouter);
  app.use("/recipes", recipesRouter);
  app.use("/progress", progressRouter);
  app.use("/export", exportRouter);
  app.use("/account", accountRouter);
  app.use("/admin", adminRouter);
  app.use("/ai", aiRouter);
  app.use("/water", waterRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
