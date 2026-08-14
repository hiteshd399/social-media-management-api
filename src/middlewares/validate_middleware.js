const validate = (source, target) => (schema) => (req, res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || source,
      message: issue.message,
    }));

    return res.status(400).json({
      success: false,
      code: "VALIDATION_FAILED",
      message: "Validation failed",
      details: errors,
      requestId: req.id,
    });
  }

  req[target] = result.data;
  next();
};

export const validate_body = validate("body", "validated_body");
export const validate_query = validate("query", "validated_query");
export const validate_params = validate("params", "validated_params");
