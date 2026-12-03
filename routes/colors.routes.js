import { Router } from "express";
import { ColorsController } from "../controllers/colors.controller.js";
import { verificarToken } from "../middleware/validationToken.js";

const colorsRouter = Router();

colorsRouter.get("/", verificarToken, async (req, res, next) => {
  try {
    const colors = await ColorsController.getColors();
    return res.status(200).json(colors);
  } catch (error) {
    next(error);
  }
});

colorsRouter.get("/color", verificarToken, async (req, res, next) => {
  try {
    const { color_id } = req.query;

    if (!color_id)
      return res.status(400).json({ error: "Falta el parámetro de color_id" });

    const color = await ColorsController.getColor(color_id);
    return res.status(200).json(color);
  } catch (error) {
    next(error);
  }
});

export default colorsRouter;
