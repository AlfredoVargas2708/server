/**
 * Middleware centralizado para manejar todos los tipos de errores
 * Proporciona respuestas estructuradas y consistentes al frontend
 * con información clara sobre qué salió mal
 */

export const errorHandler = (err, req, res, next) => {
  const timestamp = new Date().toISOString();
  const requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  // Errores de Axios (llamadas a APIs externas)
  if (err.response) {
    const status = err.response.status;
    const statusText = err.response.statusText || "Error";
    const data = err.response.data;
    
    // Log del error
    console.error(`[${requestId}] Error HTTP ${status} en ${req.method} ${req.path}:`, {
      status,
      statusText,
      message: err.message,
      data: typeof data === 'object' ? JSON.stringify(data).substring(0, 500) : data,
    });

    // Casos especiales
    if (status === 429) {
      const retryAfter = parseInt(err.response.headers["retry-after"] || "60", 10);
      return res.status(429).json({
        success: false,
        error: "rate_limit_exceeded",
        code: "API_RATE_LIMIT",
        message: "Se ha excedido el límite de solicitudes a la API externa. Por favor, intenta nuevamente más tarde.",
        details: {
          apiStatus: status,
          apiMessage: data?.detail || data?.message || statusText,
        },
        retryAfter,
        requestId,
        timestamp,
      });
    }

    if (status === 404) {
      return res.status(404).json({
        success: false,
        error: "not_found",
        code: "API_NOT_FOUND",
        message: "El recurso solicitado no fue encontrado en la API externa.",
        details: {
          apiStatus: status,
          apiMessage: data?.detail || data?.message || statusText,
        },
        requestId,
        timestamp,
      });
    }

    if (status === 401 || status === 403) {
      return res.status(status).json({
        success: false,
        error: "authentication_failed",
        code: "API_AUTH_ERROR",
        message: "Error de autenticación o autorización con la API externa.",
        details: {
          apiStatus: status,
          apiMessage: data?.detail || data?.message || statusText,
        },
        requestId,
        timestamp,
      });
    }

    if (status === 400) {
      return res.status(400).json({
        success: false,
        error: "bad_request",
        code: "API_BAD_REQUEST",
        message: "La solicitud a la API externa contenía parámetros inválidos.",
        details: {
          apiStatus: status,
          apiMessage: data?.detail || data?.message || statusText,
        },
        requestId,
        timestamp,
      });
    }

    if (status >= 500) {
      return res.status(status).json({
        success: false,
        error: "external_server_error",
        code: "API_SERVER_ERROR",
        message: "La API externa está experimentando problemas. Por favor, intenta nuevamente más tarde.",
        details: {
          apiStatus: status,
          apiMessage: data?.detail || data?.message || statusText,
        },
        requestId,
        timestamp,
      });
    }

    // Error genérico de respuesta HTTP
    return res.status(status).json({
      success: false,
      error: "external_api_error",
      code: "API_ERROR",
      message: `Error de la API externa: ${statusText}`,
      details: {
        apiStatus: status,
        apiMessage: data?.detail || data?.message || statusText,
      },
      requestId,
      timestamp,
    });
  }

  // Errores de timeout
  if (err.code === "ECONNABORTED" || err.message.includes("timeout")) {
    console.error(`[${requestId}] Timeout error en ${req.method} ${req.path}:`, err.message);
    return res.status(504).json({
      success: false,
      error: "timeout",
      code: "REQUEST_TIMEOUT",
      message: "La solicitud tardó demasiado tiempo. Por favor, intenta nuevamente.",
      details: {
        errorMessage: err.message,
      },
      requestId,
      timestamp,
    });
  }

  // Errores de conexión
  if (err.code === "ECONNREFUSED" || err.code === "ENOTFOUND") {
    console.error(`[${requestId}] Connection error en ${req.method} ${req.path}:`, err.code);
    return res.status(503).json({
      success: false,
      error: "connection_error",
      code: "API_UNREACHABLE",
      message: "No se pudo conectar a la API externa. Por favor, intenta nuevamente más tarde.",
      details: {
        errorCode: err.code,
      },
      requestId,
      timestamp,
    });
  }

  // Errores de validación (comunes en Body)
  if (err.name === "ValidationError" || err.name === "SyntaxError") {
    console.error(`[${requestId}] Validation error en ${req.method} ${req.path}:`, err.message);
    return res.status(400).json({
      success: false,
      error: "validation_error",
      code: "INVALID_INPUT",
      message: "Los datos enviados no son válidos.",
      details: {
        errorMessage: err.message,
      },
      requestId,
      timestamp,
    });
  }

  // Errores de base de datos
  if (err.name && (err.name.includes("Sequelize") || err.name.includes("Database"))) {
    console.error(`[${requestId}] Database error en ${req.method} ${req.path}:`, {
      name: err.name,
      message: err.message,
    });
    return res.status(500).json({
      success: false,
      error: "database_error",
      code: "DB_ERROR",
      message: "Ocurrió un error en la base de datos. Por favor, intenta nuevamente.",
      details: {
        errorName: err.name,
      },
      requestId,
      timestamp,
    });
  }

  // Error genérico del servidor
  console.error(`[${requestId}] Unhandled error en ${req.method} ${req.path}:`, {
    name: err.name,
    message: err.message,
    stack: err.stack,
  });

  return res.status(500).json({
    success: false,
    error: "internal_server_error",
    code: "INTERNAL_ERROR",
    message: "Ocurrió un error interno en el servidor. Por favor, intenta nuevamente.",
    details: {
      errorName: err.name || "Unknown",
      errorMessage: process.env.NODE_ENV === "development" ? err.message : undefined,
    },
    requestId,
    timestamp,
  });
};

export default errorHandler;
