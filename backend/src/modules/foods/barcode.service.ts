import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { foods } from "../../db/schema.js";
import { logger } from "../../lib/logger.js";
import { AppError } from "../../utils/AppError.js";
import { isUniqueViolation } from "../../lib/dbErrors.js";

// Open Food Facts is a free, community-maintained product database. Anyone can
// edit it, so its numbers are treated as unverified until an admin says otherwise.
const OFF_URL = "https://world.openfoodfacts.org/api/v2/product";
const TIMEOUT_MS = 6000;

// What we trust from the response, and nothing more. Unknown fields are ignored
// and anything that isn't a plain number is rejected, so a bad record can't
// smuggle text into a numeric column.
const num = z.coerce.number().finite().nonnegative();
const offSchema = z.object({
  status: z.number().optional(),
  product: z
    .object({
      product_name: z.string().optional(),
      brands: z.string().optional(),
      nutriments: z
        .object({
          "energy-kcal_100g": num.optional(),
          proteins_100g: num.optional(),
          carbohydrates_100g: num.optional(),
          fat_100g: num.optional(),
          fiber_100g: num.optional()
        })
        .partial()
    })
    .optional()
});

export const BARCODE_PATTERN = /^\d{8,14}$/;

export async function foodFromBarcode(code: string) {
  const externalId = `off:${code}`;

  const [cached] = await db.select().from(foods).where(eq(foods.externalId, externalId)).limit(1);
  if (cached) return cached;

  let body: unknown;
  try {
    const res = await fetch(`${OFF_URL}/${code}.json?fields=product_name,brands,nutriments`, {
      headers: { "User-Agent": "NutriTrack/1.0 (barcode lookup)" },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (res.status === 404) throw new AppError("NOT_FOUND", "We couldn't find that product. You can add it as a custom food.");
    if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}`);
    body = await res.json();
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.warn({ err }, "barcode lookup failed");
    throw new AppError("UNAVAILABLE", "Product lookup isn't available right now. Try again, or add the food by hand.");
  }

  const parsed = offSchema.safeParse(body);
  const product = parsed.success && parsed.data.status !== 0 ? parsed.data.product : undefined;
  const n = product?.nutriments;
  const name = product?.product_name?.trim();
  if (!product || !name) throw new AppError("NOT_FOUND", "We couldn't find that product. You can add it as a custom food.");
  if (n?.["energy-kcal_100g"] === undefined) {
    throw new AppError("BAD_REQUEST", "That product has no calorie information, so it can't be added. You can add it as a custom food.");
  }

  const values = {
    name: name.slice(0, 200),
    brand: product.brands?.split(",")[0]?.trim().slice(0, 100) || null,
    servingSize: 100,
    servingUnit: "G" as const,
    calories: n["energy-kcal_100g"],
    proteinG: n.proteins_100g ?? 0,
    carbG: n.carbohydrates_100g ?? 0,
    fatG: n.fat_100g ?? 0,
    fiberG: n.fiber_100g ?? null,
    source: "IMPORTED" as const,
    externalId,
    ownerId: null,
    verificationStatus: "UNVERIFIED" as const
  };
  // A number outside what the table allows means the record is junk.
  if (values.calories > 1000 || values.proteinG > 100 || values.carbG > 100 || values.fatG > 100) {
    throw new AppError("BAD_REQUEST", "That product's nutrition data looks wrong, so it wasn't added. You can add it as a custom food.");
  }

  try {
    const [created] = await db.insert(foods).values(values).returning();
    return created;
  } catch (err) {
    // Two people scanned the same new product at once: use the one that won.
    if (!isUniqueViolation(err)) throw err;
    const [existing] = await db.select().from(foods).where(eq(foods.externalId, externalId)).limit(1);
    if (existing) return existing;
    throw err;
  }
}
