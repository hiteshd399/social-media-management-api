import { prisma } from "../db/prisma.js";
import { system_roles } from "../constants/access.js";
import { HttpError } from "../utils/http_error.js";

// requirePermission() only checks WHETHER a user holds a permission
// (e.g. "account:read") — not WHOSE accounts they're allowed to see.
// That check lives here, in the service layer, so every route (API or
// future BFF mirror) enforces it the same way.
//
//   admin    -> sees everything
//   manager  -> sees accounts where account.managerId === user.id
//   user     -> (the "client" role) sees accounts where clientId === user.id

const scope_where_for_user = (user) => {
  if (user.roles.includes(system_roles.admin)) return {};
  if (user.roles.includes(system_roles.manager)) return { managerId: user.id };
  return { clientId: user.id };
};

export const list_accounts = async (user, { page, limit, search, platform }) => {
  const where = {
    ...scope_where_for_user(user),
    ...(platform ? { platform } : {}),
    ...(search ? { handle: { contains: search, mode: "insensitive" } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.account.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.account.count({ where }),
  ]);

  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const get_account_for_user = async (user, account_id) => {
  const account = await prisma.account.findUnique({ where: { id: account_id } });
  if (!account) {
    throw new HttpError(404, "ACCOUNT_NOT_FOUND", "Account not found");
  }

  const is_admin = user.roles.includes(system_roles.admin);
  const is_owning_manager = account.managerId === user.id;
  const is_owning_client = account.clientId === user.id;

  if (!is_admin && !is_owning_manager && !is_owning_client) {
    // 404, not 403 — avoids confirming the account exists to a user
    // with no relationship to it.
    throw new HttpError(404, "ACCOUNT_NOT_FOUND", "Account not found");
  }

  return account;
};

export const create_account = async (data) => {
  return prisma.account.create({ data });
};

export const update_account = async (user, account_id, data) => {
  await get_account_for_user(user, account_id);
  return prisma.account.update({ where: { id: account_id }, data });
};

export const delete_account = async (user, account_id) => {
  await get_account_for_user(user, account_id);
  return prisma.account.delete({ where: { id: account_id } });
};

export const list_posts_for_account = async (user, account_id, { page, limit }) => {
  await get_account_for_user(user, account_id);

  const where = { accountId: account_id };
  const [items, total] = await Promise.all([
    prisma.post.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { postedAt: "desc" },
    }),
    prisma.post.count({ where }),
  ]);

  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const create_post = async (user, account_id, data) => {
  await get_account_for_user(user, account_id);
  return prisma.post.create({ data: { ...data, accountId: account_id } });
};

export const list_metric_snapshots = async (user, account_id) => {
  await get_account_for_user(user, account_id);
  return prisma.metricSnapshot.findMany({
    where: { accountId: account_id },
    orderBy: { date: "asc" },
  });
};

export const create_metric_snapshot = async (user, account_id, data) => {
  await get_account_for_user(user, account_id);
  return prisma.metricSnapshot.create({ data: { ...data, accountId: account_id } });
};