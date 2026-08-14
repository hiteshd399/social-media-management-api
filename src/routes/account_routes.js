import { Router } from "express";
import { permissions } from "../constants/access.js";
import * as account_controller from "../controllers/account_controller.js";
import {
  authenticate,
  require_password_change_complete,
} from "../middlewares/auth_middleware.js";
import { requirePermission } from "../middlewares/authorization_middleware.js";
import {
  validate_body,
  validate_query,
} from "../middlewares/validate_middleware.js";
import {
  account_list_query_schema,
  create_account_schema,
  create_metric_snapshot_schema,
  create_post_schema,
  update_account_schema,
} from "../validators/account_validator.js";

export const account_router = Router();

account_router.get(
  "/",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.account_read),
  validate_query(account_list_query_schema),
  account_controller.list_accounts,
);

account_router.post(
  "/",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.account_create),
  validate_body(create_account_schema),
  account_controller.create_account,
);

account_router.get(
  "/:id",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.account_read),
  account_controller.get_account,
);

account_router.patch(
  "/:id",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.account_update),
  validate_body(update_account_schema),
  account_controller.update_account,
);

account_router.delete(
  "/:id",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.account_delete),
  account_controller.delete_account,
);

account_router.get(
  "/:id/posts",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.post_read),
  account_controller.list_posts,
);

account_router.post(
  "/:id/posts",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.post_create),
  validate_body(create_post_schema),
  account_controller.create_post,
);

account_router.get(
  "/:id/metrics",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.metric_read),
  account_controller.list_metrics,
);

account_router.post(
  "/:id/metrics",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.metric_create),
  validate_body(create_metric_snapshot_schema),
  account_controller.create_metric_snapshot,
);