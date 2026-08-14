export const request_context = (req) => ({
  actor_user_id: req.user?.id ?? null,
  ip_address: req.ip ?? req.socket?.remoteAddress ?? null,
  user_agent: req.get("user-agent")?.slice(0, 500) ?? null,
  request_id: req.id ?? null,
});
