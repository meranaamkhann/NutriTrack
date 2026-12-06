import pino from "pino";
import { env, isProd } from "../config/env.js";

export const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-export-token"]',
  // Login and refresh set the refresh token as a cookie; it must never be
  // written to logs.
  'res.headers["set-cookie"]',
  'req.query.token',
  "req.body.password",
  "req.body.newPassword",
  "req.body.currentPassword",
  "*.passwordHash",
  "*.tokenHash",
  "*.accessToken",
  "*.refreshToken"
];

// Database errors repeat the full query *and its parameters* in their message
// and stack. Parameters are people's emails, password hashes and token hashes,
// so they must never reach the logs, whatever went wrong.
export function scrubDbParams(text: string): string {
  return text.replace(/\nparams:[^\n]*/g, "\nparams: [hidden]").replace(/(Failed query:[^\n]*)\nparams: \[hidden\]:[^\n]*/g, "$1\nparams: [hidden]");
}

export const errSerializer = (err: unknown) => {
  const base = pino.stdSerializers.err(err as Error) as Record<string, unknown>;
  if (typeof base.message === "string") base.message = scrubDbParams(base.message).split("\nparams:")[0];
  if (typeof base.stack === "string") base.stack = scrubDbParams(base.stack);
  delete base.params;
  return base;
};

export const logger = pino({
  serializers: { err: errSerializer },
  level: process.env.LOG_LEVEL ?? (env.NODE_ENV === "test" ? "silent" : isProd ? "info" : "debug"),
  redact: { paths: REDACT_PATHS, censor: "[redacted]" }
});
