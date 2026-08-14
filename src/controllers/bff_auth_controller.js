import { env } from "../config/env.js";
import { permissions } from "../constants/access.js";
import {
  change_own_password,
  list_user_sessions,
  login_user,
  refresh_user_session,
  revoke_own_session,
  revoke_session,
} from "../services/auth_service.js";
import {
  clear_session_cookies,
  cookie_names,
  set_session_cookies,
} from "../utils/cookies.js";
import { HttpError } from "../utils/http_error.js";
import { request_context } from "../utils/request_context.js";

const require_admin_access = async (session, context) => {
  if (session.user.permissions.includes(permissions.admin_access)) return;

  await revoke_session({
    session_id: session.sessionId,
    reason: "ADMIN_ACCESS_REQUIRED",
    context,
  });
  throw new HttpError(
    403,
    "ADMIN_ACCESS_REQUIRED",
    "This account cannot access the admin panel",
  );
};

export const bff_login = async (req, res) => {
  const context = request_context(req);
  const session = await login_user(req.validated_body, context, {
    include_csrf: true,
  });

  await require_admin_access(session, context);
  set_session_cookies(res, session);

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: { user: session.user },
  });
};

export const bff_refresh = async (req, res) => {
  const refresh_token = req.cookies?.[cookie_names.refresh];
  const csrf_token = req.get("x-csrf-token");

  if (!refresh_token) {
    throw new HttpError(
      401,
      "AUTHENTICATION_REQUIRED",
      "Authentication required",
    );
  }

  const context = request_context(req);
  const session = await refresh_user_session(refresh_token, context, {
    include_csrf: true,
    csrf_token,
  });

  await require_admin_access(session, context);
  set_session_cookies(res, session);

  res.status(200).json({ success: true, data: { user: session.user } });
};

export const bff_logout = async (req, res) => {
  await revoke_session({
    session_id: req.auth.session_id,
    reason: "ADMIN_LOGOUT",
    context: request_context(req),
  });
  clear_session_cookies(res);

  res.status(200).json({ success: true, message: "Logout successful" });
};

export const bff_session = async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
      registrationEnabled: env.ALLOW_PUBLIC_REGISTRATION,
    },
  });
};

export const bff_change_password = async (req, res) => {
  await change_own_password({
    user_id: req.user.id,
    session_id: req.auth.session_id,
    current_password: req.validated_body.currentPassword,
    new_password: req.validated_body.newPassword,
    context: request_context(req),
  });

  res.status(200).json({
    success: true,
    message: "Password changed. Other sessions were revoked.",
  });
};

export const bff_sessions = async (req, res) => {
  const items = await list_user_sessions({
    user_id: req.user.id,
    current_session_id: req.auth.session_id,
  });

  res.status(200).json({ success: true, data: items });
};

export const bff_revoke_session = async (req, res) => {
  await revoke_own_session({
    session_id: req.validated_params.sessionId,
    user_id: req.user.id,
    reason: "ADMIN_REVOKED_OWN_SESSION",
    context: request_context(req),
  });

  if (req.validated_params.sessionId === req.auth.session_id) {
    clear_session_cookies(res);
  }

  res.status(200).json({ success: true, message: "Session revoked" });
};
