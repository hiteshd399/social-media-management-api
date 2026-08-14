import { HttpError } from "../utils/http_error.js";

const require_user = (req) => {
  if (!req.user) {
    throw new HttpError(
      401,
      "AUTHENTICATION_REQUIRED",
      "Authentication required",
    );
  }
};

export const requirePermission =
  (...required_permissions) =>
  (req, res, next) => {
    require_user(req);

    const has_all = required_permissions.every((permission) =>
      req.user.permissions.includes(permission),
    );

    if (!has_all) {
      throw new HttpError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "Insufficient permissions",
      );
    }

    next();
  };

export const requireAnyPermission =
  (...any_permissions) =>
  (req, res, next) => {
    require_user(req);

    const has_any = any_permissions.some((permission) =>
      req.user.permissions.includes(permission),
    );

    if (!has_any) {
      throw new HttpError(
        403,
        "INSUFFICIENT_PERMISSIONS",
        "Insufficient permissions",
      );
    }

    next();
  };

export const requireRole =
  (...required_roles) =>
  (req, res, next) => {
    require_user(req);

    const has_role = required_roles.some((role) =>
      req.user.roles.includes(role),
    );

    if (!has_role) {
      throw new HttpError(403, "INSUFFICIENT_ROLE", "Insufficient role");
    }

    next();
  };
