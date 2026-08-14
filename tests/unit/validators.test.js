import assert from "node:assert/strict";
import test from "node:test";
import {
  login_schema,
  register_schema,
} from "../../src/validators/auth_validator.js";

test("registration normalizes email and removes confirmation", () => {
  const result = register_schema.parse({
    name: "Bedrock Student",
    email: " Student@Example.COM ",
    password: "StudentPass123!",
    confirmPassword: "StudentPass123!",
  });

  assert.equal(result.email, "student@example.com");
  assert.equal("confirmPassword" in result, false);
});

test("login rejects extra input", () => {
  assert.equal(
    login_schema.safeParse({
      email: "student@example.com",
      password: "password",
      role: "admin",
    }).success,
    false,
  );
});
