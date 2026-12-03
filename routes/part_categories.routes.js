import { Router } from "express";
import { PartCategoriesController } from "../controllers/part_categories.controller.js";
import { verificarToken } from "../middleware/validationToken.js";

const partCategoriesRouter = Router();

partCategoriesRouter.get("/", verificarToken, async (_, res, next) => {
  try {
    const categories = await PartCategoriesController.getPartCategories();
    return res.status(200).json(categories);
  } catch (error) {
    next(error);
  }
});

partCategoriesRouter.get("/category", verificarToken, async (req, res, next) => {
  try {
    const { part_cat_id } = req.query;

    if (!part_cat_id) return res.status(400).json({ error: "Falta el campo de part_cat_id" });

    const category = await PartCategoriesController.getPartCategory(part_cat_id);
    return res.status(200).json(category);
  } catch (error) {
    next(error);
  }
});

export default partCategoriesRouter;
