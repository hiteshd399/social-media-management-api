import { prisma } from "../db/prisma.js";
import { to_access_user, user_access_select } from "../utils/user_access.js";

export const list_users = async (req, res) => {
  const users = await prisma.user.findMany({
    select: user_access_select,
    orderBy: { createdAt: "desc" },
  });

  res.status(200).json({
    success: true,
    data: users.map(to_access_user),
  });
};
