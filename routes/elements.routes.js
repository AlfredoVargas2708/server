import { Router } from "express";
import { ElementsController } from "../controllers/elements.controller.js";
import { verificarToken } from "../middleware/validationToken.js";

const elementsRouter = Router();

elementsRouter.get("/element", verificarToken, async (req, res, next) => {
  try {
    const { element_id } = req.query;

    if (!element_id)
      return res
        .status(400)
        .json({ error: "Falta el parámetro de element_id" });

    const element = await ElementsController.getElement(element_id);
    return res.status(200).json(element);
  } catch (error) {
    next(error);
  }
});

elementsRouter.put("/create", verificarToken, async (req, res, next) => {
  try {
    const body = req.body;

    if (!body)
      return res
        .status(400)
        .json({ error: "Falta el elemento completo para crear fila" });

    const element = await ElementsController.createElement(body);
    return res.status(201).json(element);
  } catch (error) {
    next(error);
  }
});

export default elementsRouter;
