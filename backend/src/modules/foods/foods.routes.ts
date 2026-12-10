import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { createFoodSchema, updateFoodSchema, foodIdParamSchema, searchFoodsSchema } from "./foods.schemas.js";
import * as ctrl from "./foods.controller.js";
import { BARCODE_PATTERN, foodFromBarcode } from "./barcode.service.js";
import { z } from "zod";
import { usualFoods } from "./foods.service.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { AppError } from "../../utils/AppError.js";

export const foodsRouter = Router();
foodsRouter.use(requireAuth);

foodsRouter.get("/", validate(searchFoodsSchema), ctrl.searchFoods);
foodsRouter.post("/", validate(createFoodSchema), ctrl.createFood);
foodsRouter.get("/recent", ctrl.recentFoods);
foodsRouter.get(
  "/usual",
  asyncHandler(async (req, res) => {
    const meal = z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]).safeParse(req.query.meal);
    if (!meal.success) throw new AppError("BAD_REQUEST", "Choose a meal: BREAKFAST, LUNCH, DINNER or SNACK");
    res.status(200).json(await usualFoods(req.user!.id, meal.data));
  })
);
foodsRouter.get(
  "/barcode/:code",
  asyncHandler(async (req, res) => {
    if (!BARCODE_PATTERN.test(req.params.code)) throw new AppError("BAD_REQUEST", "A barcode is 8 to 14 digits");
    res.status(200).json(await foodFromBarcode(req.params.code));
  })
);
foodsRouter.get("/:id", validate(foodIdParamSchema), ctrl.getFood);
foodsRouter.put("/:id", validate(updateFoodSchema), ctrl.updateFood);
foodsRouter.delete("/:id", validate(foodIdParamSchema), ctrl.deleteFood);
