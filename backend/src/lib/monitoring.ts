import * as Sentry from "@sentry/node";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

// Error tracking is optional: it only runs when SENTRY_DSN is set. What it
// sends is deliberately minimal. Food diaries and weights can be health data,
// so request bodies, cookies, headers and IP addresses are stripped before
// anything leaves the server.
let enabled = false;

export function initMonitoring() {
  if (!env.SENTRY_DSN) return;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: 0,
    beforeSend(event) {
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        delete event.request.headers;
        delete event.request.query_string;
      }
      delete event.user;
      return event;
    }
  });
  enabled = true;
  logger.info("error tracking enabled");
}

export function captureError(err: unknown, context?: Record<string, unknown>) {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    if (context) scope.setExtras(context);
    Sentry.captureException(err);
  });
}

export async function flushMonitoring() {
  if (enabled) await Sentry.flush(2000).catch(() => undefined);
}
