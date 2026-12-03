import { Router } from "express";
import jwt from "jsonwebtoken";
const { sign } = jwt;

const JWT_SECRET = process.env.JWT_SECRET;

const loginRouter = Router();

loginRouter.post("/auth", async (req, res, next) => {
  try {
    const token = sign({}, JWT_SECRET, { expiresIn: "15m" });

    return res.status(201).json({ token });
  } catch (error) {
    console.error("Error al obtener token de verificación:", error);
    next(error);
  }
});

export default loginRouter;
