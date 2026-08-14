import { Router } from "express";
import { permissions } from "../constants/access.js";
import { users_index } from "../controllers/admin_controller.js";
import {
  authenticate,
  require_password_change_complete,
} from "../middlewares/auth_middleware.js";
import { requirePermission } from "../middlewares/authorization_middleware.js";
import { validate_query } from "../middlewares/validate_middleware.js";
import { user_list_query_schema } from "../validators/admin_validator.js";

export const user_router = Router();

user_router.get(
  "/",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.user_read),
  validate_query(user_list_query_schema),
  users_index,
);
