import { Router } from "express";
import { SetsController } from "../controllers/sets.controller.js";
import { verificarToken } from "../middleware/validationToken.js";

const setsRouter = Router();

setsRouter.get("/set", verificarToken, async (req, res, next) => {
  try {
    const { set_num } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo set_num" });

    const set = await SetsController.getSet(set_num);
    return res.status(200).json(set);
  } catch (error) {
    next(error);
  }
});

setsRouter.get("/parts", verificarToken, async (req, res, next) => {
  try {
    const {
      set_num,
      page = 1,
      page_size = 10,
      color_id,
      part_cat_id,
      element_id,
    } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo set_num" });

    const partsSet = await SetsController.getSetParts(
      set_num,
      page,
      page_size,
      color_id,
      part_cat_id,
      element_id,
    );

    return res.status(200).json(partsSet);
  } catch (error) {
    next(error);
  }
});

setsRouter.get("/set-colors", verificarToken, async (req, res, next) => {
  try {
    const { set_num } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo de set_num" });

    const colores = await SetsController.getSetColors(set_num);
    return res.status(200).json(colores);
  } catch (error) {
    next(error);
  }
});

setsRouter.get("/minifigs", verificarToken, async (req, res, next) => {
  try {
    const { set_num, page = 1, page_size = 10 } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo set_num" });

    const minifigsSet = await SetsController.getSetMinifigs(
      set_num,
      page,
      page_size,
    );

    return res.status(200).json(minifigsSet);
  } catch (error) {
    next(error);
  }
});

setsRouter.get("/quantity-part", verificarToken, async (req, res, next) => {
  try {
    const { set_num, element_id } = req.query;

    if (!set_num || !element_id)
      return res
        .status(400)
        .json({ error: "Faltan los campos de set_num y/o element_id" });

    const quantity = await SetsController.getSetPartQuantity(
      set_num,
      element_id,
    );

    return res.status(200).json(quantity);
  } catch (error) {
    next(error);
  }
});

setsRouter.get("/instructions", verificarToken, async (req, res, next) => {
  try {
    const { set_num } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo de set_num" });

    const instructions = await SetsController.getInstructions(set_num);

    if (!instructions) {
      return res
        .status(404)
        .json({ error: "No se encontraron instrucciones para este set" });
    }

    return res.status(200).json(instructions);
  } catch (error) {
    next(error);
  }
});

setsRouter.put("/create", verificarToken, async (req, res, next) => {
  try {
    const body = req.body;

    if (!body)
      return res
        .status(400)
        .json({ error: "Falta el elemento completo para crear fila" });

    const setData = await SetsController.createSet(body);
    return res.status(201).json(setData);
  } catch (error) {
    next(error);
  }
});

export default setsRouter;
