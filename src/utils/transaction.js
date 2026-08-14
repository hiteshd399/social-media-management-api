import { prisma } from "../db/prisma.js";

export const serializable_transaction = async (work, retries = 3) => {
  let attempt = 0;

  while (attempt < retries) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
      });
    } catch (error) {
      attempt += 1;
      if (error.code !== "P2034" || attempt >= retries) throw error;
    }
  }
};
