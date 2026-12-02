import helmet from "helmet";
import cors from "cors";
import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"]
    }
  },
  crossOriginResourcePolicy: { policy: "same-site" },
  referrerPolicy: { policy: "no-referrer" }
});

export const corsMiddleware = cors({
  origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE"],
  maxAge: 600,
  allowedHeaders: ["Content-Type", "Authorization", "X-Export-Token"]
});

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  res.setHeader("x-request-id", id);
  next();
}

// Every response from this API is personal data or a credential. Telling
// browsers and shared proxies not to store any of it keeps one person's diary
// from being served to the next person on the same machine.
export function noStore(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store");
  next();
}
