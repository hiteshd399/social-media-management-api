import assert from "node:assert/strict";
import test, { after } from "node:test";
import request from "supertest";
import { app } from "../../src/app.js";
import { prisma } from "../../src/db/prisma.js";

after(async () => prisma.$disconnect());

test("seeded admin can use Bearer authentication", async () => {
  const login = await request(app).post("/api/auth/login").send({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  assert.equal(login.status, 200, login.text);
  const token = login.body.data.accessToken;

  const dashboard = await request(app)
    .get("/api/admin/dashboard")
    .set("authorization", `Bearer ${token}`);

  assert.equal(dashboard.status, 200, dashboard.text);
  assert.equal(typeof dashboard.body.data.counts.users, "number");
});

test("admin BFF requires CSRF for state changes", async () => {
  const agent = request.agent(app);
  const login = await agent.post("/bff/auth/login").send({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  assert.equal(login.status, 200, login.text);
  const csrf_cookie = login.headers["set-cookie"].find((value) =>
    value.startsWith("bedrock_admin_csrf="),
  );
  const csrf = decodeURIComponent(csrf_cookie.split(";", 1)[0].split("=")[1]);

  const denied = await agent.post("/bff/auth/logout");
  assert.equal(denied.status, 403);
  assert.equal(denied.body.code, "CSRF_TOKEN_INVALID");

  const logout = await agent.post("/bff/auth/logout").set("x-csrf-token", csrf);
  assert.equal(logout.status, 200, logout.text);
});
