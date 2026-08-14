import { env } from "../config/env.js";
import { duration_to_ms } from "./security.js";

export const cookie_names = {
  access: "bedrock_admin_access",
  refresh: "bedrock_admin_refresh",
  csrf: "bedrock_admin_csrf",
};

const base_options = {
  secure: env.COOKIE_SECURE,
  sameSite: "strict",
};

export const set_session_cookies = (res, session) => {
  res.cookie(cookie_names.access, session.accessToken, {
    ...base_options,
    httpOnly: true,
    path: "/",
    maxAge: duration_to_ms(env.ACCESS_TOKEN_EXPIRES_IN),
  });
  res.cookie(cookie_names.refresh, session.refreshToken, {
    ...base_options,
    httpOnly: true,
    path: "/bff/auth",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
  res.cookie(cookie_names.csrf, session.csrfToken, {
    ...base_options,
    httpOnly: false,
    path: "/",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
};

export const clear_session_cookies = (res) => {
  res.clearCookie(cookie_names.access, { ...base_options, path: "/" });
  res.clearCookie(cookie_names.refresh, {
    ...base_options,
    path: "/bff/auth",
  });
  res.clearCookie(cookie_names.csrf, { ...base_options, path: "/" });
};
