import jwt from "jsonwebtoken";
const { verify } = jwt;

const JWT_SECRET = process.env.JWT_SECRET;

export function verificarToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Extrae <token> tras "Bearer "

  if (!token) {
    return res.status(401).json({ error: "Token requerido" });
  }

  verify(token, JWT_SECRET, (err, payload) => {
    if (err) {
      return res.status(401).json({ error: "Token inválido o expirado" });
    }
    req.user = payload;
    next();
  });
}
