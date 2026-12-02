import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { env } from "../config/env.js";
import * as schema from "./schema.js";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DATABASE_POOL_MAX,
  // Fail a stuck query instead of tying up a pool slot (and a request) forever.
  statement_timeout: 15_000,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000
});
// An idle client that errors (e.g. the database restarted) must not crash the process.
pool.on("error", (err) => console.error("Unexpected database pool error:", err.message));
export const db = drizzle(pool, { schema });
export type Db = typeof db;
