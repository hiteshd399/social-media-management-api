import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
});

export const prisma = new PrismaClient({ adapter });

export const connect_database = async () => {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
};

export const database_identity = async () => {
  const rows = await prisma.$queryRaw`
    SELECT
      current_database() AS database_name,
      current_user AS database_user,
      version() AS server_version
  `;

  return rows[0];
};

export const disconnect_database = async () => {
  await prisma.$disconnect();
};
