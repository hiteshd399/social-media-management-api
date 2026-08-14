import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import { permissions } from "../constants/access.js";
import { prisma } from "../db/prisma.js";
import { HttpError } from "../utils/http_error.js";
import { pagination_meta, pagination_range } from "../utils/pagination.js";
import { serializable_transaction } from "../utils/transaction.js";
import { to_access_user, user_access_select } from "../utils/user_access.js";
import { write_audit } from "./audit_service.js";

const active_admin_where = {
  status: "ACTIVE",
  roles: {
    some: {
      role: {
        permissions: {
          some: { permission: { name: permissions.admin_access } },
        },
      },
    },
  },
};

export const assert_active_admin_remains = async (tx) => {
  const count = await tx.user.count({ where: active_admin_where });

  if (count < 1) {
    throw new HttpError(
      409,
      "LAST_ADMIN_REQUIRED",
      "At least one active user must keep admin access",
    );
  }
};

const ensure_roles_exist = async (tx, role_ids) => {
  const unique_ids = [...new Set(role_ids)];
  const count = await tx.role.count({ where: { id: { in: unique_ids } } });

  if (count !== unique_ids.length) {
    throw new HttpError(
      400,
      "ROLE_NOT_FOUND",
      "One or more roles do not exist",
    );
  }

  return unique_ids;
};

export const list_users = async (query) => {
  const where = {
    ...(query.status && { status: query.status }),
    ...(query.role && {
      roles: { some: { role: { name: query.role } } },
    }),
    ...(query.search && {
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
      ],
    }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      ...pagination_range(query),
      orderBy: { [query.sort]: query.order },
      select: user_access_select,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: items.map(to_access_user),
    meta: pagination_meta({ ...query, total }),
  };
};

export const get_user = async (user_id) => {
  const user = await prisma.user.findUnique({
    where: { id: user_id },
    select: user_access_select,
  });

  if (!user) throw new HttpError(404, "USER_NOT_FOUND", "User not found");
  return to_access_user(user);
};

export const create_user = async (data, context) => {
  const password_hash = await bcrypt.hash(data.password, env.BCRYPT_ROUNDS);

  const user = await serializable_transaction(async (tx) => {
    let role_ids = data.roleIds;

    if (!role_ids.length) {
      const default_role = await tx.role.findFirst({
        where: { isDefault: true },
      });
      if (!default_role) {
        throw new HttpError(
          503,
          "DEFAULT_ROLE_MISSING",
          "Default role is missing",
        );
      }
      role_ids = [default_role.id];
    }

    role_ids = await ensure_roles_exist(tx, role_ids);
    const created = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: password_hash,
        status: data.status,
        mustChangePassword: data.mustChangePassword,
        roles: {
          createMany: { data: role_ids.map((roleId) => ({ roleId })) },
        },
      },
      select: user_access_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.user.create",
      entity_type: "user",
      entity_id: created.id,
      metadata: { roleIds: role_ids, status: data.status },
    });
    return created;
  });

  return to_access_user(user);
};

export const update_user = async ({ user_id, data, context }) => {
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: user_id },
      data,
      select: user_access_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.user.update",
      entity_type: "user",
      entity_id: user_id,
      metadata: { fields: Object.keys(data) },
    });
    return updated;
  });

  return to_access_user(user);
};

export const update_user_status = async ({
  user_id,
  status,
  actor_user_id,
  context,
}) => {
  if (user_id === actor_user_id && status !== "ACTIVE") {
    throw new HttpError(
      409,
      "SELF_STATUS_CHANGE_BLOCKED",
      "You cannot suspend or archive your own account",
    );
  }

  const user = await serializable_transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: user_id },
      data: {
        status,
        archivedAt: status === "ARCHIVED" ? new Date() : null,
      },
      select: user_access_select,
    });

    if (status !== "ACTIVE") {
      await tx.session.updateMany({
        where: { userId: user_id, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: `ACCOUNT_${status}` },
      });
    }

    await assert_active_admin_remains(tx);
    await write_audit({
      client: tx,
      context,
      action: "admin.user.status.update",
      entity_type: "user",
      entity_id: user_id,
      metadata: { status },
    });
    return updated;
  });

  return to_access_user(user);
};

export const assign_user_roles = async ({
  user_id,
  role_ids,
  actor_user_id,
  context,
}) => {
  const user = await serializable_transaction(async (tx) => {
    const existing_user = await tx.user.findUnique({
      where: { id: user_id },
      select: { id: true },
    });
    if (!existing_user) {
      throw new HttpError(404, "USER_NOT_FOUND", "User not found");
    }

    const ids = await ensure_roles_exist(tx, role_ids);

    if (user_id === actor_user_id) {
      const access_count = await tx.role.count({
        where: {
          id: { in: ids },
          permissions: {
            some: { permission: { name: permissions.admin_access } },
          },
        },
      });
      if (!access_count) {
        throw new HttpError(
          409,
          "SELF_ADMIN_ACCESS_REQUIRED",
          "You cannot remove your own admin access",
        );
      }
    }

    await tx.userRole.deleteMany({ where: { userId: user_id } });
    if (ids.length) {
      await tx.userRole.createMany({
        data: ids.map((roleId) => ({ userId: user_id, roleId })),
      });
    }

    await assert_active_admin_remains(tx);
    await write_audit({
      client: tx,
      context,
      action: "admin.user.roles.update",
      entity_type: "user",
      entity_id: user_id,
      metadata: { roleIds: ids },
    });

    return tx.user.findUnique({
      where: { id: user_id },
      select: user_access_select,
    });
  });

  if (!user) throw new HttpError(404, "USER_NOT_FOUND", "User not found");
  return to_access_user(user);
};

export const reset_user_password = async ({
  user_id,
  new_password,
  context,
}) => {
  const password_hash = await bcrypt.hash(new_password, env.BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user_id },
      data: { passwordHash: password_hash, mustChangePassword: true },
    });
    await tx.session.updateMany({
      where: { userId: user_id, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: "ADMIN_PASSWORD_RESET" },
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.user.password.reset",
      entity_type: "user",
      entity_id: user_id,
    });
  });
};

export const list_admin_user_sessions = async (user_id) => {
  await get_user(user_id);
  return prisma.session.findMany({
    where: { userId: user_id },
    orderBy: { lastUsedAt: "desc" },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      expiresAt: true,
      lastUsedAt: true,
      revokedAt: true,
      revokeReason: true,
      createdAt: true,
    },
  });
};

export const revoke_admin_user_session = async ({
  user_id,
  session_id,
  context,
}) => {
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.session.updateMany({
      where: { id: session_id, userId: user_id, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: "ADMIN_REVOKED_SESSION" },
    });
    if (updated.count) {
      await write_audit({
        client: tx,
        context,
        action: "admin.user.session.revoke",
        entity_type: "session",
        entity_id: session_id,
        metadata: { userId: user_id },
      });
    }
    return updated;
  });

  if (!result.count) {
    throw new HttpError(404, "SESSION_NOT_FOUND", "Active session not found");
  }
};

export const revoke_admin_user_sessions = async ({ user_id, context }) => {
  await prisma.$transaction(async (tx) => {
    await tx.session.updateMany({
      where: { userId: user_id, revokedAt: null },
      data: {
        revokedAt: new Date(),
        revokeReason: "ADMIN_REVOKED_ALL_SESSIONS",
      },
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.user.sessions.revoke_all",
      entity_type: "user",
      entity_id: user_id,
    });
  });
};
