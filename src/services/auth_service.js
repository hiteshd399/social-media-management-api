import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import { HttpError } from "../utils/http_error.js";
import {
  create_csrf_token,
  create_refresh_token,
  hash_token,
  parse_refresh_token,
  sign_access_token,
  token_hash_matches,
} from "../utils/security.js";
import { to_access_user, user_access_select } from "../utils/user_access.js";
import { write_audit } from "./audit_service.js";

const dummy_password_hash =
  "$2b$12$8w84Q.WHfkeylYqrY82EoOVfEnwzR7yPGQlIgM.62a26Kw6ORuvFC";

const session_response = ({ user, session_id, refresh_token, csrf_token }) => ({
  sessionId: session_id,
  accessToken: sign_access_token({ user_id: user.id, session_id }),
  refreshToken: refresh_token,
  csrfToken: csrf_token,
  tokenType: "Bearer",
  expiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
  user: to_access_user(user),
});

const ensure_active_user = (user) => {
  if (user.status === "SUSPENDED") {
    throw new HttpError(403, "ACCOUNT_SUSPENDED", "This account is suspended");
  }

  if (user.status === "ARCHIVED") {
    throw new HttpError(403, "ACCOUNT_ARCHIVED", "This account is archived");
  }
};

const revoke_excess_sessions = async (tx, user_id) => {
  const active_sessions = await tx.session.findMany({
    where: { userId: user_id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const excess = active_sessions.length - env.MAX_ACTIVE_SESSIONS + 1;

  if (excess > 0) {
    await tx.session.updateMany({
      where: {
        id: { in: active_sessions.slice(0, excess).map(({ id }) => id) },
      },
      data: {
        revokedAt: new Date(),
        revokeReason: "SESSION_LIMIT_REACHED",
      },
    });
  }
};

export const register_user = async (data, context) => {
  if (!env.ALLOW_PUBLIC_REGISTRATION) {
    throw new HttpError(
      403,
      "REGISTRATION_DISABLED",
      "Public registration is disabled",
    );
  }

  const password_hash = await bcrypt.hash(data.password, env.BCRYPT_ROUNDS);

  const user = await prisma.$transaction(async (tx) => {
    const default_role = await tx.role.findFirst({
      where: { isDefault: true },
    });

    if (!default_role) {
      throw new HttpError(
        503,
        "DEFAULT_ROLE_MISSING",
        "The default registration role is not configured",
      );
    }

    const created = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: password_hash,
        roles: { create: { roleId: default_role.id } },
      },
      select: user_access_select,
    });

    await write_audit({
      client: tx,
      context,
      action: "auth.register",
      entity_type: "user",
      entity_id: created.id,
    });

    return created;
  });

  return to_access_user(user);
};

export const login_user = async (
  data,
  context,
  { include_csrf = false } = {},
) => {
  const user = await prisma.user.findUnique({
    where: { email: data.email },
    select: { ...user_access_select, passwordHash: true },
  });
  const password_matches = await bcrypt.compare(
    data.password,
    user?.passwordHash ?? dummy_password_hash,
  );

  if (!user || !password_matches) {
    throw new HttpError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password",
    );
  }

  ensure_active_user(user);

  const session_id = randomUUID();
  const refresh_token = create_refresh_token(session_id);
  const csrf_token = include_csrf ? create_csrf_token() : null;
  const expires_at = new Date(
    Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await prisma.$transaction(async (tx) => {
    await revoke_excess_sessions(tx, user.id);
    await tx.session.create({
      data: {
        id: session_id,
        userId: user.id,
        refreshTokenHash: hash_token(refresh_token),
        csrfTokenHash: csrf_token ? hash_token(csrf_token) : null,
        userAgent: context.user_agent,
        ipAddress: context.ip_address,
        expiresAt: expires_at,
      },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await write_audit({
      client: tx,
      context: { ...context, actor_user_id: user.id },
      action: "auth.login",
      entity_type: "session",
      entity_id: session_id,
    });
  });

  return session_response({
    user,
    session_id,
    refresh_token,
    csrf_token,
  });
};

export const refresh_user_session = async (
  refresh_token,
  context,
  { include_csrf = false, csrf_token = null } = {},
) => {
  const { session_id } = parse_refresh_token(refresh_token);
  const session = await prisma.session.findUnique({
    where: { id: session_id },
    include: { user: { select: user_access_select } },
  });

  if (!session) {
    throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
  }

  if (!token_hash_matches(refresh_token, session.refreshTokenHash)) {
    await prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: {
        revokedAt: new Date(),
        revokeReason: "REFRESH_TOKEN_REUSE",
      },
    });
    throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
  }

  if (
    include_csrf &&
    (!csrf_token ||
      !session.csrfTokenHash ||
      !token_hash_matches(csrf_token, session.csrfTokenHash))
  ) {
    throw new HttpError(403, "CSRF_TOKEN_INVALID", "Invalid CSRF token");
  }

  if (session.revokedAt || session.expiresAt <= new Date()) {
    throw new HttpError(401, "SESSION_EXPIRED", "The session has expired");
  }

  ensure_active_user(session.user);

  const next_refresh_token = create_refresh_token(session.id);
  const next_csrf_token = include_csrf ? create_csrf_token() : null;
  const updated = await prisma.session.updateMany({
    where: {
      id: session.id,
      refreshTokenHash: session.refreshTokenHash,
      revokedAt: null,
    },
    data: {
      refreshTokenHash: hash_token(next_refresh_token),
      csrfTokenHash: next_csrf_token ? hash_token(next_csrf_token) : null,
      lastUsedAt: new Date(),
      userAgent: context.user_agent,
      ipAddress: context.ip_address,
    },
  });

  if (updated.count !== 1) {
    throw new HttpError(
      401,
      "SESSION_ALREADY_ROTATED",
      "The session was already refreshed",
    );
  }

  return session_response({
    user: session.user,
    session_id: session.id,
    refresh_token: next_refresh_token,
    csrf_token: next_csrf_token,
  });
};

export const revoke_session = async ({ session_id, reason, context }) => {
  const result = await prisma.session.updateMany({
    where: { id: session_id, revokedAt: null },
    data: { revokedAt: new Date(), revokeReason: reason },
  });

  if (result.count) {
    await write_audit({
      context,
      action: "auth.session.revoke",
      entity_type: "session",
      entity_id: session_id,
      metadata: { reason },
    });
  }
};

export const revoke_own_session = async ({
  session_id,
  user_id,
  reason,
  context,
}) => {
  const result = await prisma.session.updateMany({
    where: { id: session_id, userId: user_id, revokedAt: null },
    data: { revokedAt: new Date(), revokeReason: reason },
  });

  if (!result.count) {
    throw new HttpError(404, "SESSION_NOT_FOUND", "Session not found");
  }

  await write_audit({
    context,
    action: "auth.session.revoke",
    entity_type: "session",
    entity_id: session_id,
    metadata: { reason },
  });
};

export const revoke_refresh_token = async ({
  refresh_token,
  reason,
  context,
}) => {
  if (!refresh_token) return;

  try {
    const { session_id } = parse_refresh_token(refresh_token);
    const session = await prisma.session.findUnique({
      where: { id: session_id },
      select: { refreshTokenHash: true },
    });
    if (
      !session ||
      !token_hash_matches(refresh_token, session.refreshTokenHash)
    ) {
      return;
    }
    await revoke_session({ session_id, reason, context });
  } catch (error) {
    if (error.code !== "INVALID_REFRESH_TOKEN") throw error;
  }
};

export const revoke_all_sessions = async ({ user_id, reason, context }) => {
  await prisma.$transaction(async (tx) => {
    await tx.session.updateMany({
      where: { userId: user_id, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
    await write_audit({
      client: tx,
      context,
      action: "auth.sessions.revoke_all",
      entity_type: "user",
      entity_id: user_id,
      metadata: { reason },
    });
  });
};

export const update_own_profile = async ({ user_id, data, context }) => {
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: user_id },
      data,
      select: user_access_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "auth.profile.update",
      entity_type: "user",
      entity_id: user_id,
      metadata: { fields: Object.keys(data) },
    });
    return updated;
  });

  return to_access_user(user);
};

export const change_own_password = async ({
  user_id,
  session_id,
  current_password,
  new_password,
  context,
}) => {
  const user = await prisma.user.findUnique({ where: { id: user_id } });
  const matches = user
    ? await bcrypt.compare(current_password, user.passwordHash)
    : false;

  if (!matches) {
    throw new HttpError(
      400,
      "CURRENT_PASSWORD_INVALID",
      "Current password is incorrect",
    );
  }

  const password_hash = await bcrypt.hash(new_password, env.BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user_id },
      data: { passwordHash: password_hash, mustChangePassword: false },
    });
    await tx.session.updateMany({
      where: {
        userId: user_id,
        id: { not: session_id },
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
        revokeReason: "PASSWORD_CHANGED",
      },
    });
    await write_audit({
      client: tx,
      context,
      action: "auth.password.change",
      entity_type: "user",
      entity_id: user_id,
    });
  });
};

export const list_user_sessions = async ({ user_id, current_session_id }) => {
  const sessions = await prisma.session.findMany({
    where: { userId: user_id, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: "desc" },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      expiresAt: true,
      lastUsedAt: true,
      createdAt: true,
    },
  });

  return sessions.map((session) => ({
    ...session,
    current: session.id === current_session_id,
  }));
};
