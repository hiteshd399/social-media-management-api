import { Router } from "express";
import { permissions } from "../constants/access.js";
import {
  bff_change_password,
  bff_login,
  bff_logout,
  bff_refresh,
  bff_revoke_session,
  bff_session,
  bff_sessions,
} from "../controllers/bff_auth_controller.js";
import { authenticate_bff } from "../middlewares/auth_middleware.js";
import { requirePermission } from "../middlewares/authorization_middleware.js";
import { require_csrf } from "../middlewares/csrf_middleware.js";
import {
  validate_body,
  validate_params,
} from "../middlewares/validate_middleware.js";
import {
  change_password_schema,
  login_schema,
  session_param_schema,
} from "../validators/auth_validator.js";

export const bff_auth_router = Router();

bff_auth_router.post("/login", validate_body(login_schema), bff_login);
bff_auth_router.post("/refresh", bff_refresh);

bff_auth_router.use(authenticate_bff);
bff_auth_router.use(requirePermission(permissions.admin_access));

bff_auth_router.get("/session", bff_session);
bff_auth_router.post("/logout", require_csrf, bff_logout);
bff_auth_router.post(
  "/change-password",
  require_csrf,
  validate_body(change_password_schema),
  bff_change_password,
);
bff_auth_router.get("/sessions", bff_sessions);
bff_auth_router.delete(
  "/sessions/:sessionId",
  require_csrf,
  validate_params(session_param_schema),
  bff_revoke_session,
);
