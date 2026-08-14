import { prisma } from "../db/prisma.js";

export const dashboard_summary = async () => {
  const now = new Date();
  const [
    users,
    activeUsers,
    suspendedUsers,
    roles,
    permissions,
    sessions,
    recentAudit,
  ] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.role.count(),
    prisma.permission.count(),
    prisma.session.count({
      where: { revokedAt: null, expiresAt: { gt: now } },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return {
    counts: {
      users,
      activeUsers,
      suspendedUsers,
      roles,
      permissions,
      activeSessions: sessions,
    },
    recentAudit,
  };
};
