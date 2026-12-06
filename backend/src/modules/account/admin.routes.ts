import { z } from "zod";
import { Router } from "express";
import { and, desc, eq, ilike, isNull, or, type SQL } from "drizzle-orm";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";
import { db } from "../../db/client.js";
import { foods, adminAuditLog } from "../../db/schema.js";

const verifyFoodSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({ status: z.enum(["VERIFIED", "FLAGGED", "UNVERIFIED"]) })
});

const listFoodsSchema = z.object({
  query: z.object({
    status: z.enum(["VERIFIED", "FLAGGED", "UNVERIFIED"]).optional(),
    q: z.string().trim().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(30),
    offset: z.coerce.number().int().min(0).default(0)
  })
});

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole("ADMIN"));

// The shared food database (not people's private foods), newest first, so an
// admin can work through what barcode scans and imports have added.
adminRouter.get(
  "/foods",
  validate(listFoodsSchema),
  asyncHandler(async (req, res) => {
    const { status, q, limit, offset } = req.query as unknown as { status?: "VERIFIED" | "FLAGGED" | "UNVERIFIED"; q?: string; limit: number; offset: number };
    const conds: SQL[] = [isNull(foods.ownerId)];
    if (status) conds.push(eq(foods.verificationStatus, status));
    if (q) conds.push(or(ilike(foods.name, `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`), ilike(foods.brand, `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`))!);
    const items = await db
      .select()
      .from(foods)
      .where(and(...conds))
      .orderBy(desc(foods.createdAt), foods.name)
      .limit(limit + 1)
      .offset(offset);
    res.status(200).json({ items: items.slice(0, limit), hasMore: items.length > limit });
  })
);

adminRouter.put(
  "/foods/:id/verify",
  validate(verifyFoodSchema),
  asyncHandler(async (req, res) => {
    const food = await db.transaction(async (tx) => {
      const [before] = await tx.select().from(foods).where(eq(foods.id, req.params.id)).limit(1);
      if (!before) throw new AppError("NOT_FOUND", "Food not found");

      const [updated] = await tx
        .update(foods)
        .set({ verificationStatus: req.body.status, updatedAt: new Date() })
        .where(eq(foods.id, req.params.id))
        .returning();

      // The change and its audit entry commit together or not at all.
      await tx.insert(adminAuditLog).values({
        adminUserId: req.user!.id,
        action: "food.verify",
        targetTable: "foods",
        targetId: req.params.id,
        detail: { from: before.verificationStatus, to: req.body.status }
      });
      return updated;
    });

    res.status(200).json(food);
  })
);

const auditLogQuerySchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(500).default(100),
    offset: z.coerce.number().int().min(0).default(0)
  })
});

adminRouter.get(
  "/audit-log",
  validate(auditLogQuerySchema),
  asyncHandler(async (req, res) => {
    const { limit, offset } = req.query as unknown as { limit: number; offset: number };
    const entries = await db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.createdAt)).limit(limit).offset(offset);
    res.status(200).json(entries);
  })
);
