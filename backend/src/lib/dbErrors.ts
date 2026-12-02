// Postgres error codes that mean "the client sent something the database
// can't hold", not "the server is broken".
export const PG_UNIQUE_VIOLATION = "23505";
export const PG_FOREIGN_KEY_VIOLATION = "23503";
export const PG_NUMERIC_OUT_OF_RANGE = "22003";

// Drizzle wraps driver errors in a DrizzleQueryError whose `.cause` is the
// original pg error (older versions threw the pg error directly). Look through
// the whole chain so callers don't depend on which one they get.
export function pgErrorCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let depth = 0; depth < 4 && typeof current === "object" && current !== null; depth++) {
    const e = current as { code?: unknown; cause?: unknown };
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) return e.code;
    current = e.cause;
  }
  return undefined;
}

export function isUniqueViolation(err: unknown): boolean {
  return pgErrorCode(err) === PG_UNIQUE_VIOLATION;
}
