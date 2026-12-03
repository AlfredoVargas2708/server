import { Router } from "express";
import { MinifigsController } from "../controllers/minifigs.controller.js";
import { verificarToken } from "../middleware/validationToken.js";

const minifigsRouter = Router();

minifigsRouter.get("/parts", verificarToken, async (req, res, next) => {
  try {
    const { set_num, page = 1, page_size = 5 } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo de set_num" });

    const parts = await MinifigsController.getMinifigParts(
      set_num,
      page,
      page_size,
    );

    return res.status(200).json(parts);
  } catch (error) {
    next(error);
  }
});

minifigsRouter.get("/sets", verificarToken, async (req, res, next) => {
  try {
    const { set_num, page = 1, page_size = 5 } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo de set_num" });

    const parts = await MinifigsController.getMinifigSets(
      set_num,
      page,
      page_size,
    );

    return res.status(200).json(parts);
  } catch (error) {
    next(error);
  }
});

minifigsRouter.get("/", verificarToken, async (req, res, next) => {
  try {
    const { set_num } = req.query;

    if (!set_num)
      return res.status(400).json({ error: "Falta el campo de set_num" });

    const minifig = await MinifigsController.getMinifig(set_num);

    return res.status(200).json(minifig);
  } catch (error) {
    next(error);
  }
});

export default minifigsRouter;
