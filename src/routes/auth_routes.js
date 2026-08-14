import { Router } from "express";
import {
  change_password,
  login,
  logout,
  logout_all,
  me,
  refresh,
  register,
  revoke_my_session,
  sessions,
  update_me,
} from "../controllers/auth_controller.js";
import { authenticate } from "../middlewares/auth_middleware.js";
import {
  validate_body,
  validate_params,
} from "../middlewares/validate_middleware.js";
import {
  change_password_schema,
  login_schema,
  optional_refresh_schema,
  refresh_schema,
  register_schema,
  session_param_schema,
  update_profile_schema,
} from "../validators/auth_validator.js";

export const auth_router = Router();

auth_router.post("/register", validate_body(register_schema), register);
auth_router.post("/login", validate_body(login_schema), login);
auth_router.post("/refresh", validate_body(refresh_schema), refresh);
auth_router.post(
  "/logout",
  authenticate,
  validate_body(optional_refresh_schema),
  logout,
);
auth_router.post("/logout-all", authenticate, logout_all);
auth_router.get("/me", authenticate, me);
auth_router.patch(
  "/me",
  authenticate,
  validate_body(update_profile_schema),
  update_me,
);
auth_router.post(
  "/change-password",
  authenticate,
  validate_body(change_password_schema),
  change_password,
);
auth_router.get("/sessions", authenticate, sessions);
auth_router.delete(
  "/sessions/:sessionId",
  authenticate,
  validate_params(session_param_schema),
  revoke_my_session,
);
