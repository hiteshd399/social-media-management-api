import { readFile, writeFile } from "node:fs/promises";
import swagger_autogen from "swagger-autogen";
import { mkdir } from "node:fs/promises";

const output_file = "./src/docs/swagger_output.json";

const document = {
  openapi: "3.0.3",
  info: {
    title: "Bedrock Node RBAC API",
    version: "1.0.0",
    description:
      "Express, Prisma, PostgreSQL, revocable JWT sessions, relational RBAC, file uploads, and an administration BFF.",
  },
  servers: [{ url: "http://localhost:8888", description: "Local API" }],
  tags: [
    { name: "System" },
    { name: "Authentication" },
    { name: "Admin users" },
    { name: "Admin roles" },
    { name: "Admin permissions" },
    { name: "Admin audit" },
    { name: "Uploads" },
    { name: "Admin BFF" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      adminCookie: {
        type: "apiKey",
        in: "cookie",
        name: "bedrock_admin_access",
      },
      csrfHeader: { type: "apiKey", in: "header", name: "x-csrf-token" },
    },
    "@schemas": {
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          code: { type: "string", example: "VALIDATION_FAILED" },
          message: { type: "string" },
          requestId: { type: "string", format: "uuid" },
          details: { type: "array", items: { type: "object" } },
        },
      },
      RegisterInput: {
        type: "object",
        required: ["name", "email", "password", "confirmPassword"],
        properties: {
          name: { type: "string", example: "Aarav Sharma" },
          email: {
            type: "string",
            format: "email",
            example: "aarav@example.com",
          },
          password: {
            type: "string",
            format: "password",
            example: "Passw0rd!",
          },
          confirmPassword: {
            type: "string",
            format: "password",
            example: "Passw0rd!",
          },
        },
      },
      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: {
            type: "string",
            format: "email",
            example: "admin@bedrock.com",
          },
          password: { type: "string", format: "password" },
        },
      },
      RefreshInput: {
        type: "object",
        required: ["refreshToken"],
        properties: { refreshToken: { type: "string" } },
      },
      ChangePasswordInput: {
        type: "object",
        required: ["currentPassword", "newPassword", "confirmPassword"],
        properties: {
          currentPassword: { type: "string", format: "password" },
          newPassword: { type: "string", format: "password" },
          confirmPassword: { type: "string", format: "password" },
        },
      },
      UserInput: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: { type: "string" },
          email: { type: "string", format: "email" },
          password: { type: "string", format: "password" },
          roleIds: { type: "array", items: { type: "string", format: "uuid" } },
          status: { type: "string", enum: ["ACTIVE", "SUSPENDED"] },
          mustChangePassword: { type: "boolean", default: true },
        },
      },
      RoleInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", example: "editor" },
          description: { type: "string", nullable: true },
          permissionIds: {
            type: "array",
            items: { type: "string", format: "uuid" },
          },
          isDefault: { type: "boolean" },
        },
      },
      PermissionInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", example: "course:update" },
          description: { type: "string", nullable: true },
        },
      },
      AccessUser: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "ARCHIVED"] },
          mustChangePassword: { type: "boolean" },
          avatarUrl: { type: "string", nullable: true },
          roles: { type: "array", items: { type: "string" } },
          permissions: { type: "array", items: { type: "string" } },
          lastLoginAt: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
    },
  },
};

const summaries = {
  "GET /api/health": "Check whether the process is alive",
  "GET /api/ready": "Check whether PostgreSQL is reachable",
  "POST /api/auth/register": "Register a user with the default role",
  "POST /api/auth/login": "Create an API session",
  "POST /api/auth/refresh": "Rotate an API refresh token",
  "POST /api/auth/logout": "Revoke the current API session",
  "POST /api/auth/logout-all": "Revoke every session for the current user",
  "GET /api/auth/me": "Read the current user and effective access",
  "PATCH /api/auth/me": "Update the current user profile",
  "POST /api/auth/change-password": "Change the current user password",
  "GET /api/auth/sessions": "List active sessions for the current user",
  "DELETE /api/auth/sessions/{sessionId}": "Revoke one owned session",
  "GET /api/admin/dashboard": "Read administration totals and recent activity",
  "GET /api/admin/users": "List users",
  "POST /api/admin/users": "Create a user",
  "GET /api/admin/users/{id}": "Read a user",
  "PATCH /api/admin/users/{id}": "Update a user profile",
  "PATCH /api/admin/users/{id}/status": "Suspend, restore, or archive a user",
  "PUT /api/admin/users/{id}/roles": "Replace the roles assigned to a user",
  "POST /api/admin/users/{id}/reset-password": "Set a temporary user password",
  "GET /api/admin/users/{id}/sessions": "List every session for a user",
  "DELETE /api/admin/users/{id}/sessions":
    "Revoke every active session for a user",
  "DELETE /api/admin/users/{userId}/sessions/{sessionId}":
    "Revoke one user session",
  "GET /api/admin/roles": "List roles and their permissions",
  "POST /api/admin/roles": "Create a role",
  "GET /api/admin/roles/{id}": "Read a role",
  "PATCH /api/admin/roles/{id}": "Update a role",
  "PUT /api/admin/roles/{id}/permissions":
    "Replace permissions granted by a role",
  "DELETE /api/admin/roles/{id}": "Delete a custom role",
  "GET /api/admin/permissions": "List permissions",
  "POST /api/admin/permissions": "Create a permission",
  "GET /api/admin/permissions/{id}": "Read a permission",
  "PATCH /api/admin/permissions/{id}": "Update a permission",
  "DELETE /api/admin/permissions/{id}": "Delete a custom permission",
  "GET /api/admin/audit-logs": "List security and administration events",
  "GET /api/users/": "List users through the stable legacy route",
  "POST /api/uploads/single": "Upload one file",
  "POST /api/uploads/multiple": "Upload up to five files",
  "POST /bff/auth/login": "Create an admin browser session",
  "POST /bff/auth/refresh": "Rotate admin browser cookies",
  "GET /bff/auth/session": "Read the current admin browser session",
  "POST /bff/auth/logout": "Revoke the admin browser session",
  "POST /bff/auth/change-password": "Change an admin browser password",
  "GET /bff/auth/sessions": "List owned admin browser sessions",
  "DELETE /bff/auth/sessions/{sessionId}":
    "Revoke an owned admin browser session",
};

const request_schemas = {
  "POST /api/auth/register": "RegisterInput",
  "POST /api/auth/login": "LoginInput",
  "POST /api/auth/refresh": "RefreshInput",
  "POST /api/auth/change-password": "ChangePasswordInput",
  "POST /api/admin/users": "UserInput",
  "POST /api/admin/roles": "RoleInput",
  "POST /api/admin/permissions": "PermissionInput",
  "POST /bff/auth/login": "LoginInput",
  "POST /bff/auth/change-password": "ChangePasswordInput",
};

const tag_for = (path) => {
  if (path.startsWith("/bff")) return "Admin BFF";
  if (path.includes("/permissions")) return "Admin permissions";
  if (path.includes("/roles")) return "Admin roles";
  if (path.includes("/users") || path === "/api/users/") return "Admin users";
  if (path.includes("audit")) return "Admin audit";
  if (path.includes("upload")) return "Uploads";
  if (path.includes("auth")) return "Authentication";
  return "System";
};

const is_public = (key) =>
  [
    "GET /api/health",
    "GET /api/ready",
    "POST /api/auth/register",
    "POST /api/auth/login",
    "POST /api/auth/refresh",
    "POST /bff/auth/login",
    "POST /bff/auth/refresh",
  ].includes(key);

const created_responses = new Set([
  "POST /api/auth/register",
  "POST /api/admin/users",
  "POST /api/admin/roles",
  "POST /api/admin/permissions",
  "POST /api/uploads/single",
  "POST /api/uploads/multiple",
  "POST /bff/users",
  "POST /bff/roles",
  "POST /bff/permissions",
]);

await mkdir("./src/docs", { recursive: true });
const result = await swagger_autogen({ openapi: "3.0.0" })(
  output_file,
  ["./src/app.js"],
  document,
);

if (!result?.success) throw new Error("Swagger document generation failed");

const generated = JSON.parse(await readFile(output_file, "utf8"));
delete generated.paths["/admin/{*path}"];
generated.paths["/api/users"] = generated.paths["/api/users/"];
delete generated.paths["/api/users/"];

for (const [path, methods] of Object.entries(generated.paths)) {
  for (const [method, operation] of Object.entries(methods)) {
    const key = `${method.toUpperCase()} ${path}`;
    operation.summary = summaries[key] || `${method.toUpperCase()} ${path}`;
    operation.tags = [tag_for(path)];
    operation.parameters = (operation.parameters || []).filter(
      (parameter) => parameter.name !== "authorization",
    );
    operation.responses = {
      200: { description: "Successful response" },
      ...(created_responses.has(key) && {
        201: { description: "Resource created" },
      }),
      400: {
        description: "Validation failed",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      401: { description: "Authentication required or session invalid" },
      403: {
        description: "Permission, account, password, or CSRF check failed",
      },
      409: { description: "Resource conflict or protected RBAC invariant" },
      500: { description: "Unexpected server error" },
      503: { description: "Database unavailable" },
    };
    if (!is_public(key)) {
      operation.security = path.startsWith("/bff")
        ? [{ adminCookie: [], csrfHeader: [] }]
        : [{ bearerAuth: [] }];
    }
    const schema = request_schemas[key];
    if (schema) {
      operation.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: `#/components/schemas/${schema}` },
          },
        },
      };
    }
  }
}

await writeFile(output_file, `${JSON.stringify(generated, null, 2)}\n`);
console.log(`Swagger document generated at ${output_file}`);
