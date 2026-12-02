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

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (env.NODE_ENV === "test" ? "silent" : isProd ? "info" : "debug"),
  redact: { paths: REDACT_PATHS, censor: "[redacted]" }
});
