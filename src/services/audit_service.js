import { prisma } from "../db/prisma.js";
import { pagination_meta, pagination_range } from "../utils/pagination.js";

export const write_audit = async ({
  client = prisma,
  context = {},
  action,
  entity_type,
  entity_id = null,
  metadata = null,
}) => {
  const safe_metadata = metadata
    ? { ...metadata, requestId: context.request_id ?? undefined }
    : context.request_id
      ? { requestId: context.request_id }
      : undefined;

  return client.auditLog.create({
    data: {
      actorUserId: context.actor_user_id ?? null,
      action,
      entityType: entity_type,
      entityId: entity_id,
      metadata: safe_metadata,
      ipAddress: context.ip_address ?? null,
      userAgent: context.user_agent ?? null,
    },
  });
};

export const list_audit_logs = async (query) => {
  const where = {
    ...(query.action && {
      action: { contains: query.action, mode: "insensitive" },
    }),
    ...(query.entityType && {
      entityType: { contains: query.entityType, mode: "insensitive" },
    }),
    ...(query.actorUserId && { actorUserId: query.actorUserId }),
    ...((query.from || query.to) && {
      createdAt: {
        ...(query.from && { gte: query.from }),
        ...(query.to && { lte: query.to }),
      },
    }),
    ...(query.search && {
      OR: [
        { action: { contains: query.search, mode: "insensitive" } },
        { entityType: { contains: query.search, mode: "insensitive" } },
        { actor: { email: { contains: query.search, mode: "insensitive" } } },
      ],
    }),
  };
  const range = pagination_range(query);
  const [items, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      ...range,
      orderBy: { createdAt: query.order },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        actor: {
          select: { id: true, name: true, email: true },
        },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { items, meta: pagination_meta({ ...query, total }) };
};
