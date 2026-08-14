import { system_roles } from "../constants/access.js";
import { prisma } from "../db/prisma.js";
import { HttpError } from "../utils/http_error.js";
import { pagination_meta, pagination_range } from "../utils/pagination.js";
import { serializable_transaction } from "../utils/transaction.js";
import { write_audit } from "./audit_service.js";

const permission_select = {
  id: true,
  name: true,
  description: true,
  isSystem: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { roles: true } },
};

const to_permission = (permission) => ({
  id: permission.id,
  name: permission.name,
  description: permission.description,
  isSystem: permission.isSystem,
  roleCount: permission._count.roles,
  createdAt: permission.createdAt,
  updatedAt: permission.updatedAt,
});

export const list_permissions = async (query) => {
  const where = query.search
    ? {
        OR: [
          { name: { contains: query.search, mode: "insensitive" } },
          { description: { contains: query.search, mode: "insensitive" } },
        ],
      }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.permission.findMany({
      where,
      ...pagination_range(query),
      orderBy: { [query.sort]: query.order },
      select: permission_select,
    }),
    prisma.permission.count({ where }),
  ]);

  return {
    items: items.map(to_permission),
    meta: pagination_meta({ ...query, total }),
  };
};

export const get_permission = async (permission_id) => {
  const permission = await prisma.permission.findUnique({
    where: { id: permission_id },
    select: permission_select,
  });

  if (!permission) {
    throw new HttpError(404, "PERMISSION_NOT_FOUND", "Permission not found");
  }
  return to_permission(permission);
};

export const create_permission = async (data, context) => {
  const permission = await serializable_transaction(async (tx) => {
    const admin_role = await tx.role.findUnique({
      where: { name: system_roles.admin },
    });
    if (!admin_role) {
      throw new HttpError(
        503,
        "SYSTEM_ADMIN_ROLE_MISSING",
        "System admin role is missing",
      );
    }

    const created = await tx.permission.create({
      data: {
        name: data.name,
        description: data.description,
        roles: { create: { roleId: admin_role.id } },
      },
      select: permission_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.permission.create",
      entity_type: "permission",
      entity_id: created.id,
      metadata: { name: created.name },
    });
    return created;
  });

  return to_permission(permission);
};

export const update_permission = async ({ permission_id, data, context }) => {
  const permission = await prisma.$transaction(async (tx) => {
    const existing = await tx.permission.findUnique({
      where: { id: permission_id },
    });
    if (!existing) {
      throw new HttpError(404, "PERMISSION_NOT_FOUND", "Permission not found");
    }
    if (existing.isSystem && data.name && data.name !== existing.name) {
      throw new HttpError(
        409,
        "SYSTEM_PERMISSION_NAME_LOCKED",
        "System permission names cannot be changed",
      );
    }

    const updated = await tx.permission.update({
      where: { id: permission_id },
      data,
      select: permission_select,
    });
    await write_audit({
      client: tx,
      context,
      action: "admin.permission.update",
      entity_type: "permission",
      entity_id: permission_id,
      metadata: { fields: Object.keys(data) },
    });
    return updated;
  });

  return to_permission(permission);
};

export const delete_permission = async ({ permission_id, context }) => {
  await prisma.$transaction(async (tx) => {
    const permission = await tx.permission.findUnique({
      where: { id: permission_id },
    });
    if (!permission) {
      throw new HttpError(404, "PERMISSION_NOT_FOUND", "Permission not found");
    }
    if (permission.isSystem) {
      throw new HttpError(
        409,
        "SYSTEM_PERMISSION_LOCKED",
        "System permissions cannot be deleted",
      );
    }

    await tx.permission.delete({ where: { id: permission_id } });
    await write_audit({
      client: tx,
      context,
      action: "admin.permission.delete",
      entity_type: "permission",
      entity_id: permission_id,
      metadata: { name: permission.name },
    });
  });
};
