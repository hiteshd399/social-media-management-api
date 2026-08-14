import * as account_service from "../services/account_service.js";

// Express 5 forwards rejected promises to the error middleware automatically,
// same as admin_controller.js — no try/catch wrapper needed here.

export const list_accounts = async (req, res) => {
  const result = await account_service.list_accounts(req.user, req.validated_query);
  res.status(200).json({ success: true, data: result.items, meta: result.meta });
};

export const get_account = async (req, res) => {
  const account = await account_service.get_account_for_user(req.user, req.params.id);
  res.status(200).json({ success: true, data: account });
};

export const create_account = async (req, res) => {
  const account = await account_service.create_account(req.validated_body);
  res.status(201).json({ success: true, data: account });
};

export const update_account = async (req, res) => {
  const account = await account_service.update_account(
    req.user,
    req.params.id,
    req.validated_body,
  );
  res.status(200).json({ success: true, data: account });
};

export const delete_account = async (req, res) => {
  await account_service.delete_account(req.user, req.params.id);
  res.status(200).json({ success: true, message: "Account deleted" });
};

export const list_posts = async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const result = await account_service.list_posts_for_account(req.user, req.params.id, {
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json({ success: true, data: result.items, meta: result.meta });
};

export const create_post = async (req, res) => {
  const post = await account_service.create_post(req.user, req.params.id, req.validated_body);
  res.status(201).json({ success: true, data: post });
};

export const list_metrics = async (req, res) => {
  const snapshots = await account_service.list_metric_snapshots(req.user, req.params.id);
  res.status(200).json({ success: true, data: snapshots });
};

export const create_metric_snapshot = async (req, res) => {
  const snapshot = await account_service.create_metric_snapshot(
    req.user,
    req.params.id,
    req.validated_body,
  );
  res.status(201).json({ success: true, data: snapshot });
};