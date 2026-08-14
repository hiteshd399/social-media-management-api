import { permissions, system_roles } from "../constants/access.js";
import { prisma } from "../db/prisma.js";
import { HttpError } from "../utils/http_error.js";
import { pagination_meta, pagination_range } from "../utils/pagination.js";
import { serializable_transaction } from "../utils/transaction.js";
import { write_audit } from "./audit_service.js";
import { assert_active_admin_remains } from "./admin_user_service.js";

const role_select = {
  id: true,
  name: true,
  description: true,
  isSystem: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { users: true } },
  permissions: {
    orderBy: { permission: { name: "asc" } },
    select: {
      permission: {
        select: {
          id: true,
          name: true,
          description: true,
          isSystem: true,
        },
      },
    },
  },
};

const to_role = (role) => ({
  id: role.id,
  name: role.name,
  description: role.description,
  isSystem: role.isSystem,
  isDefault: role.isDefault,
  userCount: role._count.users,
  permissions: role.permissions.map(({ permission }) => permission),
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
});

const ensure_permissions_exist = async (tx, permission_ids) => {
  const ids = [...new Set(permission_ids)];
  const count = await tx.permission.count({ where: { id: { in: ids } } });

  if (count !== ids.length) {
    throw new HttpError(
      400,
      "PERMISSION_NOT_FOUND",
      "One or more permissions do not exist",
    );
  }

  return ids;
};

export const list_roles = async (query) => {
  const where = query.search
    ? {
        OR: [
          { name: { contains: query.search, mode: "insensitive" } },
          { description: { contains: query.search, mode: "insensitive" } },
        ],
      }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.role.findMany({
      where,
      ...pagination_range(query),
      orderBy: { [query.sort]: query.order },
      select: role_select,
    }),
    prisma.role.count({ where }),
  ]);

  return {
    items: items.map(to_role),
    meta: pagination_meta({ ...query, total }),
  };
};

export const get_role = async (role_id) => {
  const role = await prisma.role.findUnique({
    where: { id: role_id },
    select: role_select,
  });

  if (!role) throw new HttpError(404, "ROLE_NOT_FOUND", "Role not found");
  return to_role(role);
};

export const create_role = async (data, context) => {
  const role = await serializable_transaction(async (tx) => {
    const permission_ids = await ensure_permissions_exist(
      tx,
      data.permissionIds,
    );

    if (data.isDefault) {
      await tx.role.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    const created = await tx.role.create({
      data: {
        name: data.name,
        description: data.description,
        isDefault: data.isDefault,
        ...(permission_ids.length && {
          permissions: {
            createMany: {
              data: permission_ids.map((permissionId) => ({ permissionId })),
            },
          },
        }),
      },
      select: role_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.role.create",
      entity_type: "role",
      entity_id: created.id,
      metadata: { permissionIds: permission_ids, isDefault: data.isDefault },
    });
    return created;
  });

  return to_role(role);
};

export const update_role = async ({ role_id, data, context }) => {
  const role = await serializable_transaction(async (tx) => {
    const existing = await tx.role.findUnique({ where: { id: role_id } });
    if (!existing) throw new HttpError(404, "ROLE_NOT_FOUND", "Role not found");

    if (existing.isSystem && data.name && data.name !== existing.name) {
      throw new HttpError(
        409,
        "SYSTEM_ROLE_NAME_LOCKED",
        "System role names cannot be changed",
      );
    }
    if (existing.isDefault && data.isDefault === false) {
      throw new HttpError(
        409,
        "DEFAULT_ROLE_REQUIRED",
        "Choose another default role instead of clearing the current default",
      );
    }

    if (data.isDefault === true) {
      await tx.role.updateMany({
        where: { id: { not: role_id }, isDefault: true },
        data: { isDefault: false },
      });
    }

    const updated = await tx.role.update({
      where: { id: role_id },
      data,
      select: role_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.role.update",
      entity_type: "role",
      entity_id: role_id,
      metadata: { fields: Object.keys(data) },
    });
    return updated;
  });

  return to_role(role);
};

export const assign_role_permissions = async ({
  role_id,
  permission_ids,
  context,
}) => {
  const role = await serializable_transaction(async (tx) => {
    const existing = await tx.role.findUnique({ where: { id: role_id } });
    if (!existing) throw new HttpError(404, "ROLE_NOT_FOUND", "Role not found");

    const ids = await ensure_permissions_exist(tx, permission_ids);
    if (existing.name === system_roles.admin) {
      const admin_access = await tx.permission.findUnique({
        where: { name: permissions.admin_access },
        select: { id: true },
      });
      if (!admin_access || !ids.includes(admin_access.id)) {
        throw new HttpError(
          409,
          "SYSTEM_ADMIN_ACCESS_REQUIRED",
          "The system admin role must keep admin access",
        );
      }
    }

    await tx.rolePermission.deleteMany({ where: { roleId: role_id } });
    if (ids.length) {
      await tx.rolePermission.createMany({
        data: ids.map((permissionId) => ({ roleId: role_id, permissionId })),
      });
    }

    await assert_active_admin_remains(tx);
    await write_audit({
      client: tx,
      context,
      action: "admin.role.permissions.update",
      entity_type: "role",
      entity_id: role_id,
      metadata: { permissionIds: ids },
    });
    return tx.role.findUnique({ where: { id: role_id }, select: role_select });
  });

  return to_role(role);
};

export const delete_role = async ({ role_id, context }) => {
  await serializable_transaction(async (tx) => {
    const role = await tx.role.findUnique({ where: { id: role_id } });
    if (!role) throw new HttpError(404, "ROLE_NOT_FOUND", "Role not found");
    if (role.isSystem) {
      throw new HttpError(
        409,
        "SYSTEM_ROLE_LOCKED",
        "System roles cannot be deleted",
      );
    }
    if (role.isDefault) {
      throw new HttpError(
        409,
        "DEFAULT_ROLE_LOCKED",
        "The default role cannot be deleted",
      );
    }

    const assigned_users = await tx.userRole.count({
      where: { roleId: role_id },
    });
    if (assigned_users > 0) {
      throw new HttpError(
        409,
        "ROLE_IN_USE",
        "Reassign users before deleting this role",
      );
    }

    await tx.role.delete({ where: { id: role_id } });
    await assert_active_admin_remains(tx);
    await write_audit({
      client: tx,
      context,
      action: "admin.role.delete",
      entity_type: "role",
      entity_id: role_id,
      metadata: { name: role.name },
    });
  });
};
