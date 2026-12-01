/**
 * Test simple para verificar que el middleware de error 429 funciona
 * Ejecutar con: node tests/rate-limit.test.js
 */

import express from 'express';
import rateLimitHandler from '../middleware/rateLimitHandler.js';

// Crear una app de prueba
const app = express();
app.use(express.json());

// Ruta de prueba que simula un error 429
app.get('/test-429', (req, res, next) => {
  const error = new Error('Rate Limited');
  error.response = {
    status: 429,
    headers: {
      'retry-after': '60'
    }
  };
  next(error);
});

// Ruta de prueba que simula un error diferente
app.get('/test-500', (req, res, next) => {
  const error = new Error('Internal Server Error');
  error.response = {
    status: 500,
    headers: {}
  };
  next(error);
});

// Usar el middleware de error
app.use(rateLimitHandler);

// Usar un middleware de error por defecto para otros errores
app.use((err, req, res, next) => {
  console.log('Error no manejado:', err.message);
  return res.status(500).json({ error: 'Error no manejado por rateLimitHandler' });
});

// Iniciar servidor de prueba
const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Servidor de prueba en http://localhost:${PORT}`);
  console.log('Pruebas:');
  console.log(`  - GET http://localhost:${PORT}/test-429 (debe retornar 429)`);
  console.log(`  - GET http://localhost:${PORT}/test-500 (debe retornar 500)`);
});
