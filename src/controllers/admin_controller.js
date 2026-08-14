import {
  assign_user_roles,
  create_user,
  get_user,
  list_admin_user_sessions,
  list_users,
  reset_user_password,
  revoke_admin_user_session,
  revoke_admin_user_sessions,
  update_user,
  update_user_status,
} from "../services/admin_user_service.js";
import { list_audit_logs } from "../services/audit_service.js";
import { dashboard_summary } from "../services/dashboard_service.js";
import {
  create_permission,
  delete_permission,
  get_permission,
  list_permissions,
  update_permission,
} from "../services/permission_service.js";
import {
  assign_role_permissions,
  create_role,
  delete_role,
  get_role,
  list_roles,
  update_role,
} from "../services/role_service.js";
import { request_context } from "../utils/request_context.js";

const ok = (res, data, message) =>
  res.status(200).json({ success: true, ...(message && { message }), data });

export const dashboard = async (req, res) => ok(res, await dashboard_summary());

export const users_index = async (req, res) =>
  ok(res, await list_users(req.validated_query));

export const users_show = async (req, res) =>
  ok(res, await get_user(req.validated_params.id));

export const users_create = async (req, res) => {
  const user = await create_user(req.validated_body, request_context(req));
  res.status(201).json({ success: true, message: "User created", data: user });
};

export const users_update = async (req, res) =>
  ok(
    res,
    await update_user({
      user_id: req.validated_params.id,
      data: req.validated_body,
      context: request_context(req),
    }),
    "User updated",
  );

export const users_update_status = async (req, res) =>
  ok(
    res,
    await update_user_status({
      user_id: req.validated_params.id,
      status: req.validated_body.status,
      actor_user_id: req.user.id,
      context: request_context(req),
    }),
    "User status updated",
  );

export const users_update_roles = async (req, res) =>
  ok(
    res,
    await assign_user_roles({
      user_id: req.validated_params.id,
      role_ids: req.validated_body.roleIds,
      actor_user_id: req.user.id,
      context: request_context(req),
    }),
    "User roles updated",
  );

export const users_reset_password = async (req, res) => {
  await reset_user_password({
    user_id: req.validated_params.id,
    new_password: req.validated_body.newPassword,
    context: request_context(req),
  });
  ok(
    res,
    null,
    "Temporary password set. The user must change it at next login.",
  );
};

export const users_sessions = async (req, res) =>
  ok(res, await list_admin_user_sessions(req.validated_params.id));

export const users_revoke_session = async (req, res) => {
  await revoke_admin_user_session({
    user_id: req.validated_params.userId,
    session_id: req.validated_params.sessionId,
    context: request_context(req),
  });
  ok(res, null, "Session revoked");
};

export const users_revoke_sessions = async (req, res) => {
  await revoke_admin_user_sessions({
    user_id: req.validated_params.id,
    context: request_context(req),
  });
  ok(res, null, "All user sessions revoked");
};

export const roles_index = async (req, res) =>
  ok(res, await list_roles(req.validated_query));

export const roles_show = async (req, res) =>
  ok(res, await get_role(req.validated_params.id));

export const roles_create = async (req, res) => {
  const role = await create_role(req.validated_body, request_context(req));
  res.status(201).json({ success: true, message: "Role created", data: role });
};

export const roles_update = async (req, res) =>
  ok(
    res,
    await update_role({
      role_id: req.validated_params.id,
      data: req.validated_body,
      context: request_context(req),
    }),
    "Role updated",
  );

export const roles_update_permissions = async (req, res) =>
  ok(
    res,
    await assign_role_permissions({
      role_id: req.validated_params.id,
      permission_ids: req.validated_body.permissionIds,
      context: request_context(req),
    }),
    "Role permissions updated",
  );

export const roles_destroy = async (req, res) => {
  await delete_role({
    role_id: req.validated_params.id,
    context: request_context(req),
  });
  ok(res, null, "Role deleted");
};

export const permissions_index = async (req, res) =>
  ok(res, await list_permissions(req.validated_query));

export const permissions_show = async (req, res) =>
  ok(res, await get_permission(req.validated_params.id));

export const permissions_create = async (req, res) => {
  const permission = await create_permission(
    req.validated_body,
    request_context(req),
  );
  res.status(201).json({
    success: true,
    message: "Permission created",
    data: permission,
  });
};

export const permissions_update = async (req, res) =>
  ok(
    res,
    await update_permission({
      permission_id: req.validated_params.id,
      data: req.validated_body,
      context: request_context(req),
    }),
    "Permission updated",
  );

export const permissions_destroy = async (req, res) => {
  await delete_permission({
    permission_id: req.validated_params.id,
    context: request_context(req),
  });
  ok(res, null, "Permission deleted");
};

export const audit_index = async (req, res) =>
  ok(res, await list_audit_logs(req.validated_query));
