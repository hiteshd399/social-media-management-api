export const user_access_select = {
  id: true,
  name: true,
  email: true,
  status: true,
  mustChangePassword: true,
  avatarUrl: true,
  lastLoginAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  roles: {
    select: {
      role: {
        select: {
          name: true,
          permissions: {
            select: {
              permission: {
                select: { name: true },
              },
            },
          },
        },
      },
    },
  },
};

export const to_access_user = (user) => {
  const roles = user.roles.map((user_role) => user_role.role.name);
  const permissions = [
    ...new Set(
      user.roles.flatMap((user_role) =>
        user_role.role.permissions.map(
          (role_permission) => role_permission.permission.name,
        ),
      ),
    ),
  ];

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    avatarUrl: user.avatarUrl,
    roles,
    permissions,
    lastLoginAt: user.lastLoginAt,
    archivedAt: user.archivedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};
