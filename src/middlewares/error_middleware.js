import multer from "multer";

export const not_found = (req, res) => {
  res.status(404).json({
    success: false,
    code: "ROUTE_NOT_FOUND",
    message: `Route ${req.method} ${req.originalUrl} was not found`,
    requestId: req.id,
  });
};

export const error_handler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      code: error.code,
      message:
        error.code === "LIMIT_FILE_SIZE" ? "File is too large" : error.message,
      requestId: req.id,
    });
  }

  let status_code = error.status_code ?? 500;
  let code = error.code ?? "INTERNAL_SERVER_ERROR";
  let message = error.message ?? "Internal server error";
  let details = error.details;

  if (["P1000", "P1001", "P1002", "P1017"].includes(error.code)) {
    status_code = 503;
    code = "DATABASE_UNAVAILABLE";
    message = "The database is unavailable";
    details = undefined;
  } else if (error.code === "P2002") {
    status_code = 409;
    code = "UNIQUE_CONSTRAINT_VIOLATION";
    message = "A record with that unique value already exists";
    details = undefined;
  } else if (error.code === "P2003") {
    status_code = 409;
    code = "RELATED_RECORD_CONFLICT";
    message = "This record is still used by another resource";
    details = undefined;
  } else if (error.code === "P2025") {
    status_code = 404;
    code = "RECORD_NOT_FOUND";
    message = "The requested record was not found";
    details = undefined;
  }

  if (status_code >= 500) {
    req.log?.error({ err: error, request_id: req.id }, "Request failed");
    message = "Internal server error";
    if (status_code === 503) {
      message = "The database is unavailable";
    }
  }

  const response = {
    success: false,
    code,
    message,
    requestId: req.id,
  };

  if (details) {
    response.details = details;
  }

  return res.status(status_code).json(response);
};
