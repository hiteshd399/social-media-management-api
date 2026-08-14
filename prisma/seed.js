import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import { PrismaClient } from "../src/generated/prisma/client.js";
import {
  permissions,
  system_permission_definitions,
  system_roles,
} from "../src/constants/access.js";
const required_environment = [
  "DATABASE_URL",
  "ADMIN_NAME",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
];
for (const key of required_environment) {
  if (!process.env[key]) {
    throw new Error(`${key} is required for database seeding`);
  }
}
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const seed = async () => {
  const password_hash = await bcrypt.hash(
    process.env.ADMIN_PASSWORD,
    Number(process.env.BCRYPT_ROUNDS || 12),
  );
  const result = await prisma.$transaction(async (tx) => {
    const seeded_permissions = [];
    for (const definition of system_permission_definitions) {
      const permission = await tx.permission.upsert({
        where: { name: definition.name },
        update: { description: definition.description, isSystem: true },
        create: { ...definition, isSystem: true },
      });
      seeded_permissions.push(permission);
    }
    await tx.role.updateMany({
      where: { isDefault: true, name: { not: system_roles.user } },
      data: { isDefault: false },
    });
    const admin_role = await tx.role.upsert({
      where: { name: system_roles.admin },
      update: {
        description: "Full administrative access",
        isSystem: true,
        isDefault: false,
      },
      create: {
        name: system_roles.admin,
        description: "Full administrative access",
        isSystem: true,
      },
    });
    const user_role = await tx.role.upsert({
      where: { name: system_roles.user },
      update: {
        description: "Default role for registered users",
        isSystem: true,
        isDefault: true,
      },
      create: {
        name: system_roles.user,
        description: "Default role for registered users",
        isSystem: true,
        isDefault: true,
      },
    });
    const manager_role = await tx.role.upsert({
      where: { name: system_roles.manager },
      update: {
        description: "Manages assigned client social accounts",
        isSystem: true,
        isDefault: false,
      },
      create: {
        name: system_roles.manager,
        description: "Manages assigned client social accounts",
        isSystem: true,
      },
    });
    const every_permission = await tx.permission.findMany({
      select: { id: true },
    });
    await tx.rolePermission.createMany({
      data: every_permission.map(({ id }) => ({
        roleId: admin_role.id,
        permissionId: id,
      })),
      skipDuplicates: true,
    });
    const upload_permission = seeded_permissions.find(
      ({ name }) => name === permissions.file_upload,
    );
    await tx.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: user_role.id,
          permissionId: upload_permission.id,
        },
      },
      update: {},
      create: {
        roleId: user_role.id,
        permissionId: upload_permission.id,
      },
    });
    const manager_permission_names = [
      permissions.account_read,
      permissions.account_create,
      permissions.account_update,
      permissions.post_read,
      permissions.post_create,
      permissions.post_update,
      permissions.metric_read,
      permissions.metric_create,
    ];
    const manager_permissions = seeded_permissions.filter(({ name }) =>
      manager_permission_names.includes(name),
    );
    await tx.rolePermission.createMany({
      data: manager_permissions.map(({ id }) => ({
        roleId: manager_role.id,
        permissionId: id,
      })),
      skipDuplicates: true,
    });
    const client_permission_names = [
      permissions.account_read,
      permissions.post_read,
      permissions.metric_read,
    ];
    const client_permissions = seeded_permissions.filter(({ name }) =>
      client_permission_names.includes(name),
    );
    await tx.rolePermission.createMany({
      data: client_permissions.map(({ id }) => ({
        roleId: user_role.id,
        permissionId: id,
      })),
      skipDuplicates: true,
    });
    const admin = await tx.user.upsert({
      where: { email: process.env.ADMIN_EMAIL.toLowerCase() },
      update: {
        name: process.env.ADMIN_NAME,
      },
      create: {
        name: process.env.ADMIN_NAME,
        email: process.env.ADMIN_EMAIL.toLowerCase(),
        passwordHash: password_hash,
        status: "ACTIVE",
      },
    });
    await tx.userRole.upsert({
      where: {
        userId_roleId: { userId: admin.id, roleId: admin_role.id },
      },
      update: {},
      create: { userId: admin.id, roleId: admin_role.id },
    });
    return {
      adminEmail: admin.email,
      permissionCount: seeded_permissions.length,
      roles: [admin_role.name, user_role.name, manager_role.name],
    };
  });
  console.log("Seed completed", result);
};
seed()
  .catch((error) => {
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });