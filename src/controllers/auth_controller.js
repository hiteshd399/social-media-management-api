import {
  change_own_password,
  list_user_sessions,
  login_user,
  refresh_user_session,
  register_user,
  revoke_all_sessions,
  revoke_own_session,
  revoke_refresh_token,
  revoke_session,
  update_own_profile,
} from "../services/auth_service.js";
import { request_context } from "../utils/request_context.js";

export const register = async (req, res) => {
  const user = await register_user(req.validated_body, request_context(req));

  res.status(201).json({
    success: true,
    message: "Registration successful",
    data: user,
  });
};

export const login = async (req, res) => {
  const session = await login_user(req.validated_body, request_context(req));

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: session,
  });
};

export const refresh = async (req, res) => {
  const session = await refresh_user_session(
    req.validated_body.refreshToken,
    request_context(req),
  );

  res.status(200).json({ success: true, data: session });
};

export const logout = async (req, res) => {
  const context = request_context(req);

  await revoke_session({
    session_id: req.auth.session_id,
    reason: "USER_LOGOUT",
    context,
  });
  await revoke_refresh_token({
    refresh_token: req.validated_body.refreshToken,
    reason: "USER_LOGOUT",
    context,
  });

  res.status(200).json({ success: true, message: "Logout successful" });
};

export const logout_all = async (req, res) => {
  await revoke_all_sessions({
    user_id: req.user.id,
    reason: "USER_LOGOUT_ALL",
    context: request_context(req),
  });

  res.status(200).json({ success: true, message: "All sessions were revoked" });
};

export const me = async (req, res) => {
  res.status(200).json({ success: true, data: req.user });
};

export const update_me = async (req, res) => {
  const user = await update_own_profile({
    user_id: req.user.id,
    data: req.validated_body,
    context: request_context(req),
  });

  res.status(200).json({
    success: true,
    message: "Profile updated",
    data: user,
  });
};

export const change_password = async (req, res) => {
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

export const sessions = async (req, res) => {
  const items = await list_user_sessions({
    user_id: req.user.id,
    current_session_id: req.auth.session_id,
  });

  res.status(200).json({ success: true, data: items });
};

export const revoke_my_session = async (req, res) => {
  await revoke_own_session({
    session_id: req.validated_params.sessionId,
    user_id: req.user.id,
    reason: "USER_REVOKED_SESSION",
    context: request_context(req),
  });

  res.status(200).json({ success: true, message: "Session revoked" });
};
