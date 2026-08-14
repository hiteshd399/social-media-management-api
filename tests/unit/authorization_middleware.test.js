import assert from "node:assert/strict";
import test from "node:test";
import {
  requireAnyPermission,
  requirePermission,
  requireRole,
} from "../../src/middlewares/authorization_middleware.js";

const run = (middleware, user) => {
  let called = false;
  middleware({ user }, {}, () => {
    called = true;
  });
  return called;
};

test("requirePermission requires every permission", () => {
  assert.equal(
    run(requirePermission("user:read", "user:update"), {
      roles: ["admin"],
      permissions: ["user:read", "user:update"],
    }),
    true,
  );
  assert.throws(
    () =>
      run(requirePermission("user:read", "user:update"), {
        roles: ["admin"],
        permissions: ["user:read"],
      }),
    { code: "INSUFFICIENT_PERMISSIONS" },
  );
});

test("requireAnyPermission accepts one matching permission", () => {
  assert.equal(
    run(requireAnyPermission("file:upload", "file:manage"), {
      roles: ["user"],
      permissions: ["file:upload"],
    }),
    true,
  );
});

test("requireRole accepts one matching role", () => {
  assert.equal(
    run(requireRole("admin", "editor"), {
      roles: ["editor"],
      permissions: [],
    }),
    true,
  );
});

test("authorization requires an authenticated user", () => {
  assert.throws(() => run(requirePermission("user:read"), undefined), {
    code: "AUTHENTICATION_REQUIRED",
  });
});
