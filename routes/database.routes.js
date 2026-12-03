import { Router } from "express";
import { sequelize } from "../database/models.js";
import { DatabaseController } from "../controllers/database.controller.js";
import { verificarToken } from "../middleware/validationToken.js";

const databaseRouter = Router();

databaseRouter.get("/test", verificarToken, async (req, res, next) => {
  try {
    await sequelize.authenticate();
    return res
      .status(200)
      .json({ message: "Connection has been established successfully." });
  } catch (error) {
    next(error);
  }
});

databaseRouter.post("/create", verificarToken, async (req, res, next) => {
  try {
    const body = req.body;
    await DatabaseController.createOperacion(body);
    return res.status(200).json({ message: "Pedido Creado Correctamente" });
  } catch (error) {
    next(error);
  }
});

databaseRouter.get("/", verificarToken, async (req, res, next) => {
  try {
    const {
      sortOrder = "ASC",
      sortField = "operation_id",
      page = 1,
      rows = 5,
    } = req.query;

    const validOrder = ["ASC", "DESC"].includes(sortOrder.toUpperCase())
      ? sortOrder.toUpperCase()
      : "ASC";

    let filters = {};
    if (req.query.filter) {
      try {
        filters = JSON.parse(req.query.filter);
        if (
          typeof filters !== "object" ||
          filters === null ||
          Array.isArray(filters)
        ) {
          filters = {};
        }
      } catch (parseError) {
        filters = {};
      }
    }

    const operations = await DatabaseController.getOperations(
      sortField,
      validOrder,
      Math.max(1, Number(page) || 1),
      Math.max(1, Number(rows) || 5),
      filters,
    );

    return res.status(200).json(operations);
  } catch (error) {
    next(error);
  }
});

databaseRouter.put("/status/:id", verificarToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = req.body;
    await DatabaseController.editStatusOperation(id, body);
    return res.status(201).json({ message: "Operación editada correctamente" });
  } catch (error) {
    next(error);
  }
});

databaseRouter.put("/edit-operation/:id", verificarToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { field, value } = req.body;

    if (!field || !value)
      return res
        .status(400)
        .json({ error: "Faltan los campos de field y/o value" });

    await DatabaseController.editOperation(id, field, value);
    return res.status(201).json({ message: "Operación editada correctamente" });
  } catch (error) {
    next(error);
  }
});

databaseRouter.delete("/delete-operation/:id", verificarToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    await DatabaseController.deleteOperation(id);
    return res
      .status(201)
      .json({ message: "Operación Eliminada Correctamente" });
  } catch (error) {
    next(error);
  }
});

export default databaseRouter;
