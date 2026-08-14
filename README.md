# Bedrock Node RBAC API

Bedrock is a reusable Node.js API and administration starter. It provides Express 5, PostgreSQL 17, Prisma 7, Zod 4, revocable JWT sessions, relational role based access control, an HttpOnly cookie BFF, a vanilla JavaScript admin panel, Swagger, Multer uploads, audit logs, tests, Docker, and Podman support.

Students can clone this project, replace the sample domain with their own resources, and keep the identity and administration foundation.

## What is included

- Public registration controlled by an environment variable
- Short lived JWT access tokens and rotating opaque refresh tokens
- Server stored sessions with logout, logout all, session limit, and revocation
- Multiple roles per user and multiple permissions per role
- `requirePermission`, `requireAnyPermission`, and `requireRole` middleware
- User suspension and archive states instead of destructive account deletion
- Last active administrator protection
- Default role and protected system role invariants
- Administration API at `/api/admin`
- Administration BFF at `/bff`
- Same origin admin panel at `/admin`
- CSRF protection for browser state changes
- Security headers, CORS allowlist, rate limiting, request IDs, and redacted logs
- Single and multiple file uploads
- Public static files at `/uploads/{storedName}`
- Generated OpenAPI document and Swagger UI
- Unit, integration, and browser test setup
- Database diagnostic command

## Requirements

- Node.js 22.12 or newer
- npm
- PostgreSQL 15 or newer, either native or in Docker or Podman

## Local quick start

Clone the repository and enter the project directory:

```bash
git clone https://github.com/DipakShrestha-ADS/bedrock_node_rbac_api_with_bff.git
cd bedrock_node_rbac_api_with_bff
npm install
```

On macOS, Linux, or Git Bash:

```bash
cp .env.example .env
docker compose up -d database
npm run db:deploy
npm run db:seed
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
docker compose up -d database
npm run db:deploy
npm run db:seed
npm run dev
```

Open these URLs after startup:

- Admin panel: <http://localhost:8888/admin>
- Swagger UI: <http://localhost:8888/api-docs>
- Liveness: <http://localhost:8888/api/health>
- Readiness: <http://localhost:8888/api/ready>

The local seed account comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Change those values before sharing or deploying the application.

## Environment variables

| Variable                    | Purpose                                         | Local default            |
| --------------------------- | ----------------------------------------------- | ------------------------ |
| `NODE_ENV`                  | Runtime mode                                    | `development`            |
| `PORT`                      | Express port                                    | `8888`                   |
| `DATABASE_URL`              | Prisma PostgreSQL connection                    | Port `5556` database URL |
| `JWT_SECRET`                | Access token signing key, minimum 32 characters | Development value only   |
| `ACCESS_TOKEN_EXPIRES_IN`   | Short access token lifetime                     | `15m`                    |
| `REFRESH_TOKEN_TTL_DAYS`    | Browser and API refresh session lifetime        | `30`                     |
| `MAX_ACTIVE_SESSIONS`       | Active sessions kept per user                   | `10`                     |
| `BCRYPT_ROUNDS`             | Password hash work factor                       | `12`                     |
| `ALLOW_PUBLIC_REGISTRATION` | Enables `POST /api/auth/register`               | `true`                   |
| `ENABLE_API_DOCS`           | Enables Swagger UI                              | `true`                   |
| `COOKIE_SECURE`             | Sends admin cookies only over HTTPS             | `false` locally          |
| `TRUST_PROXY`               | Express trusted proxy hops                      | `0` locally              |
| `CORS_ORIGINS`              | Comma separated browser origins                 | `http://localhost:8888`  |
| `LOG_LEVEL`                 | Pino log level                                  | `info`                   |
| `ADMIN_NAME`                | Seed administrator name                         | `Bedrock Admin`          |
| `ADMIN_EMAIL`               | Seed administrator email                        | `admin@bedrock.com`      |
| `ADMIN_PASSWORD`            | Seed administrator password                     | Development value only   |

Production should use a secret manager for `DATABASE_URL`, `JWT_SECRET`, and `ADMIN_PASSWORD`. Set `COOKIE_SECURE=true` behind HTTPS.

### Generate `JWT_SECRET`

Generate a new value for every environment. Do not reuse the same secret across development, testing, staging, and production.

Windows PowerShell:

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"
```

macOS or Linux terminal:

```bash
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"
```

Copy the generated value into `JWT_SECRET` in `.env`. The command creates a 48-byte random value represented as 96 hexadecimal characters.

### Generate `ADMIN_PASSWORD`

Generate this separately from `JWT_SECRET`. The following command produces a strong 32-byte random password using characters that are safe in an environment file and within bcrypt's 72-byte input limit.

Windows PowerShell:

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('base64url'))"
```

macOS or Linux terminal:

```bash
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('base64url'))"
```

Copy the generated value into `ADMIN_PASSWORD` in `.env`. Store production credentials in a secret manager and never commit them to Git.

## PostgreSQL setup

### Docker

```bash
docker compose up -d database
docker compose ps
```

### Podman

Start the Podman machine on macOS or Windows when required:

```bash
podman machine init
podman machine start
podman compose up -d database
podman compose ps
```

Run `podman machine init` only when a machine does not exist.

### Native PostgreSQL on Windows

Install PostgreSQL with the official Windows installer. Open SQL Shell from the Start menu and sign in with the `postgres` account created by the installer.

```sql
CREATE USER bedrock_rbac_user WITH PASSWORD 'bedrock_rbac_password';
CREATE DATABASE bedrock_rbac_db OWNER bedrock_rbac_user;
\q
```

Native PostgreSQL normally listens on port `5432`, so update `.env`:

```dotenv
POSTGRES_PORT=5432
DATABASE_URL=postgresql://bedrock_rbac_user:bedrock_rbac_password@localhost:5432/bedrock_rbac_db?schema=public
```

pgAdmin is optional. Prisma connects directly through `DATABASE_URL`.

### Diagnose database credentials

```bash
npm run db:doctor
```

The command prints the requested host, database, user, connected database, connected user, and PostgreSQL version. It never prints the password.

PostgreSQL reads `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` only when its data directory is initialized. Changing `.env` does not change credentials stored in an existing named volume. For disposable local data, stop the Compose project, remove only that project's PostgreSQL volume, and start the database again. Never remove a volume that contains data you need.

## Prisma workflow

Generate the client and apply committed migrations:

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

Create a migration only during development after changing `prisma/schema.prisma`:

```bash
npm run db:migrate -- --name describe_your_change
```

Open the visual database editor:

```bash
npm run db:studio
```

The seed is idempotent. It updates the system permissions, preserves custom permissions and custom assignments, ensures one default `user` role, grants every available permission to the `admin` role, and creates the configured administrator when it does not exist. Later runs update the administrator name but never reset the existing password.

## Authentication model

An access JWT contains only `sub` for the user ID and `sid` for the session ID. It does not contain roles or permissions. Authentication loads the session, user status, current roles, and current permissions from PostgreSQL on every request. Access changes therefore apply immediately.

API clients use:

```http
Authorization: Bearer ACCESS_TOKEN
```

The admin browser uses three cookies:

- `bedrock_admin_access`: HttpOnly access JWT
- `bedrock_admin_refresh`: HttpOnly rotating refresh token, limited to `/bff/auth`
- `bedrock_admin_csrf`: readable CSRF token used by the admin client

Unsafe BFF methods also require the CSRF value in `x-csrf-token`. Cookies use `SameSite=Strict`. The refresh token is stored only as a SHA-256 hash in PostgreSQL.

## RBAC model

`UserRole` implements the many to many user and role relation. `RolePermission` implements the many to many role and permission relation. A user's effective permissions are deduplicated across all assigned roles.

The seed creates these 20 permissions:

| Permission                | Capability                         |
| ------------------------- | ---------------------------------- |
| `admin:access`            | Enter the administration surface   |
| `dashboard:read`          | Read dashboard statistics          |
| `audit:read`              | Read audit logs                    |
| `file:upload`             | Upload files                       |
| `user:read`               | Read users                         |
| `user:create`             | Create users                       |
| `user:update`             | Update user profiles               |
| `user:status:update`      | Suspend, restore, or archive users |
| `user:roles:update`       | Replace user roles                 |
| `user:password:reset`     | Set temporary passwords            |
| `user:sessions:revoke`    | Inspect and revoke user sessions   |
| `role:read`               | Read roles                         |
| `role:create`             | Create roles                       |
| `role:update`             | Update roles                       |
| `role:delete`             | Delete custom roles                |
| `role:permissions:update` | Replace permissions on a role      |
| `permission:read`         | Read permissions                   |
| `permission:create`       | Create permissions                 |
| `permission:update`       | Update permissions                 |
| `permission:delete`       | Delete custom permissions          |

Authorization helpers have deliberate semantics:

```js
requirePermission("user:read", "user:update"); // Every listed permission
requireAnyPermission("file:upload", "file:manage"); // At least one
requireRole("admin", "editor"); // At least one role
```

The admin application checks `admin:access` at entry and checks the exact permission again for each resource action. System roles and permissions cannot be deleted. The final active user with admin access cannot be suspended, archived, or stripped of access.

## Response format

Successful responses use:

```json
{
  "success": true,
  "message": "Optional message",
  "data": {}
}
```

Failed responses use a stable code and request ID:

```json
{
  "success": false,
  "code": "INSUFFICIENT_PERMISSIONS",
  "message": "Insufficient permissions",
  "requestId": "f72b15e4-d28a-4966-adfe-a33c55ef90f4"
}
```

Common statuses are `400` validation, `401` authentication, `403` authorization or account policy, `404` missing resource, `409` uniqueness or protected invariant, and `503` database unavailable. Database credentials and stack traces are never returned to clients.

## API route reference

### System

| Method and route            | Access                             | Response                                                                                       |
| --------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /api/health`           | Public                             | Process liveness message. It does not query PostgreSQL.                                        |
| `GET /api/ready`            | Public                             | Readiness message after a successful `SELECT 1`. Returns `503` when PostgreSQL is unavailable. |
| `GET /api-docs`             | Public when `ENABLE_API_DOCS=true` | Swagger UI generated by `npm run docs:generate`.                                               |
| `GET /uploads/{storedName}` | Public                             | Streams an uploaded file from `src/uploads`.                                                   |
| `GET /admin`                | Public shell, authenticated data   | Serves the admin SPA. BFF calls enforce authentication.                                        |

### API authentication

| Method and route                        | Access                | Request                                             | Result                                                                                       |
| --------------------------------------- | --------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `POST /api/auth/register`               | Public when enabled   | `name`, `email`, `password`, `confirmPassword`      | Creates an active user with the default role.                                                |
| `POST /api/auth/login`                  | Public, rate limited  | `email`, `password`                                 | Returns access token, opaque refresh token, expiry, session ID, and user access.             |
| `POST /api/auth/refresh`                | Public token exchange | `refreshToken`                                      | Rotates the refresh token and returns a new access token. Reuse revokes the session.         |
| `POST /api/auth/logout`                 | Bearer                | Optional `refreshToken`                             | Revokes the authenticated session and a verified matching refresh session.                   |
| `POST /api/auth/logout-all`             | Bearer                | None                                                | Revokes every session owned by the user.                                                     |
| `GET /api/auth/me`                      | Bearer                | None                                                | Returns profile, status, roles, and effective permissions.                                   |
| `PATCH /api/auth/me`                    | Bearer                | At least one of `name`, `avatarUrl`                 | Updates the current profile. `avatarUrl` may be `null`.                                      |
| `POST /api/auth/change-password`        | Bearer                | `currentPassword`, `newPassword`, `confirmPassword` | Changes the password, clears the temporary-password requirement, and revokes other sessions. |
| `GET /api/auth/sessions`                | Bearer                | None                                                | Lists active owned sessions and marks the current session.                                   |
| `DELETE /api/auth/sessions/{sessionId}` | Bearer                | UUID path parameter                                 | Revokes an owned session. It never revokes another user's session.                           |

Passwords contain 8 or more characters and at most 72 UTF-8 bytes. Emails are trimmed and stored lowercase.

### Administration users

All routes require Bearer authentication, a completed password change, `admin:access`, and the permission listed below.

| Method and route                                        | Permission             | Request or query                                                                | Result                                                                      |
| ------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `GET /api/admin/dashboard`                              | `dashboard:read`       | None                                                                            | Counts users, roles, permissions, active sessions, and recent audit events. |
| `GET /api/admin/users`                                  | `user:read`            | `page`, `limit`, `search`, `status`, `role`, `sort`, `order`                    | Paginated users with effective access.                                      |
| `POST /api/admin/users`                                 | `user:create`          | `name`, `email`, `password`, optional `roleIds`, `status`, `mustChangePassword` | Creates a user. Empty `roleIds` assigns the default role.                   |
| `GET /api/admin/users/{id}`                             | `user:read`            | User UUID                                                                       | One user with roles and permissions.                                        |
| `PATCH /api/admin/users/{id}`                           | `user:update`          | At least one of `name`, `email`, `avatarUrl`                                    | Updated user.                                                               |
| `PATCH /api/admin/users/{id}/status`                    | `user:status:update`   | `status`: `ACTIVE`, `SUSPENDED`, or `ARCHIVED`                                  | Updates status. Non-active status revokes active sessions.                  |
| `PUT /api/admin/users/{id}/roles`                       | `user:roles:update`    | `roleIds` array                                                                 | Atomically replaces role assignments.                                       |
| `POST /api/admin/users/{id}/reset-password`             | `user:password:reset`  | `newPassword`, `confirmPassword`                                                | Sets a temporary password, forces a password change, and revokes sessions.  |
| `GET /api/admin/users/{id}/sessions`                    | `user:sessions:revoke` | User UUID                                                                       | Lists active, expired, and revoked sessions for the user.                   |
| `DELETE /api/admin/users/{id}/sessions`                 | `user:sessions:revoke` | User UUID                                                                       | Revokes all active sessions for the user.                                   |
| `DELETE /api/admin/users/{userId}/sessions/{sessionId}` | `user:sessions:revoke` | User and session UUIDs                                                          | Revokes that session only when it belongs to the user.                      |
| `GET /api/users`                                        | `user:read`            | Same query as admin user list                                                   | Stable compatibility alias for the user list.                               |

List metadata contains `page`, `limit`, `total`, and `pages`. Limits range from 1 to 100.

### Administration roles

| Method and route                        | Permission                | Request or query                                             | Result                                                                                 |
| --------------------------------------- | ------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `GET /api/admin/roles`                  | `role:read`               | `page`, `limit`, `search`, `sort`, `order`                   | Paginated roles, permissions, type, default flag, and user count.                      |
| `POST /api/admin/roles`                 | `role:create`             | `name`, optional `description`, `permissionIds`, `isDefault` | Creates a custom role.                                                                 |
| `GET /api/admin/roles/{id}`             | `role:read`               | Role UUID                                                    | One role with permissions.                                                             |
| `PATCH /api/admin/roles/{id}`           | `role:update`             | At least one of `name`, `description`, `isDefault`           | Updates the role. System role names are locked.                                        |
| `PUT /api/admin/roles/{id}/permissions` | `role:permissions:update` | `permissionIds` array                                        | Atomically replaces permission grants. The system admin role must keep `admin:access`. |
| `DELETE /api/admin/roles/{id}`          | `role:delete`             | Role UUID                                                    | Deletes an unused custom non-default role. Reassign its users first.                   |

Only one role can have `isDefault=true`. Selecting a new default clears the previous default inside the same serializable transaction.

### Administration permissions and audit

| Method and route                     | Permission          | Request or query                                                                        | Result                                                              |
| ------------------------------------ | ------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `GET /api/admin/permissions`         | `permission:read`   | `page`, `limit`, `search`, `sort`, `order`                                              | Paginated permissions and role counts.                              |
| `POST /api/admin/permissions`        | `permission:create` | `name`, optional `description`                                                          | Creates a custom permission and grants it to the system admin role. |
| `GET /api/admin/permissions/{id}`    | `permission:read`   | Permission UUID                                                                         | One permission.                                                     |
| `PATCH /api/admin/permissions/{id}`  | `permission:update` | At least one of `name`, `description`                                                   | Updates a permission. System permission names are locked.           |
| `DELETE /api/admin/permissions/{id}` | `permission:delete` | Permission UUID                                                                         | Deletes a custom permission and its role joins.                     |
| `GET /api/admin/audit-logs`          | `audit:read`        | `page`, `limit`, `search`, `action`, `entityType`, `actorUserId`, `from`, `to`, `order` | Paginated audit events with actor and request context.              |

Role and permission names use lowercase letters, numbers, colons, underscores, or hyphens. Examples are `editor` and `course:update`.

### File uploads

| Method and route             | Permission    | Multipart field                     | Result                                                               |
| ---------------------------- | ------------- | ----------------------------------- | -------------------------------------------------------------------- |
| `POST /api/uploads/single`   | `file:upload` | One `file`                          | Returns stored name, original name, MIME type, size, and public URL. |
| `POST /api/uploads/multiple` | `file:upload` | One to five repeated `files` fields | Returns an array of uploaded file records.                           |

JPEG, PNG, WebP, and PDF files up to 5 MB each are accepted. Multer generates storage names. The public `/uploads` route is appropriate for a teaching starter, but sensitive production files need private object storage, malware scanning, signed downloads, and authorization.

### Admin BFF routes

The admin SPA calls these routes with same origin cookies. Do not send Bearer tokens from the admin client.

| Method and route                        | Access                         | Request                   | Result                                                           |
| --------------------------------------- | ------------------------------ | ------------------------- | ---------------------------------------------------------------- |
| `POST /bff/auth/login`                  | Public, rate limited           | `email`, `password`       | Requires `admin:access`, creates cookies, returns the user only. |
| `POST /bff/auth/refresh`                | Refresh cookie and CSRF header | None                      | Rotates refresh, access, and CSRF values.                        |
| `GET /bff/auth/session`                 | Admin cookie                   | None                      | Returns current admin user and registration setting.             |
| `POST /bff/auth/logout`                 | Admin cookie and CSRF          | None                      | Revokes the current session and clears cookies.                  |
| `POST /bff/auth/change-password`        | Admin cookie and CSRF          | Same password body as API | Changes password and revokes other sessions.                     |
| `GET /bff/auth/sessions`                | Admin cookie                   | None                      | Lists owned active sessions.                                     |
| `DELETE /bff/auth/sessions/{sessionId}` | Admin cookie and CSRF          | Session UUID              | Revokes an owned session and clears cookies when it is current.  |

The complete admin resource API is mirrored under `/bff`:

```text
/api/admin/dashboard                    -> /bff/dashboard
/api/admin/users...                     -> /bff/users...
/api/admin/roles...                     -> /bff/roles...
/api/admin/permissions...               -> /bff/permissions...
/api/admin/audit-logs                   -> /bff/audit-logs
```

Each mirrored route uses the same method, request body, query, response, and granular permission documented above. GET, HEAD, and OPTIONS calls do not require a CSRF header. POST, PUT, PATCH, and DELETE calls require `x-csrf-token`.

## Request examples

Register:

```bash
curl -X POST http://localhost:8888/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Aarav Sharma","email":"aarav@example.com","password":"Passw0rd!","confirmPassword":"Passw0rd!"}'
```

Login and copy `data.accessToken` and `data.refreshToken` from the response:

```bash
curl -X POST http://localhost:8888/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@bedrock.com","password":"ChangeThisAdminPassword123!"}'
```

Read the dashboard:

```bash
curl http://localhost:8888/api/admin/dashboard \
  -H 'Authorization: Bearer ACCESS_TOKEN'
```

Create a permission:

```bash
curl -X POST http://localhost:8888/api/admin/permissions \
  -H 'Authorization: Bearer ACCESS_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"name":"course:update","description":"Update courses"}'
```

Upload one PDF:

```bash
curl -X POST http://localhost:8888/api/uploads/single \
  -H 'Authorization: Bearer ACCESS_TOKEN' \
  -F 'file=@./notes.pdf'
```

Swagger users select Authorize and enter only the JWT. Swagger adds the `Bearer` prefix.

## Admin panel

Visit <http://localhost:8888/admin> and sign in with an account that has `admin:access`. Navigation and action buttons follow effective permissions. The server still enforces every permission, so hiding a button is only a user experience feature and never the security boundary.

The panel supports:

- Dashboard totals and recent activity
- User creation and profile updates
- User status, role, temporary password, and session controls
- Role creation, default selection, and permission assignment
- Permission creation and custom permission maintenance
- Audit log review
- Current profile and session revocation
- Forced password change before administration access
- Silent access-token refresh

## Scripts

| Command                             | Purpose                                                     |
| ----------------------------------- | ----------------------------------------------------------- |
| `npm run dev`                       | Generate Swagger and start Nodemon                          |
| `npm start`                         | Start the API without file watching                         |
| `npm run docs:generate`             | Generate `src/docs/swagger_output.json` from Express routes |
| `npm run lint`                      | Run ESLint                                                  |
| `npm run format`                    | Format supported files with Prettier                        |
| `npm run format:check`              | Check formatting                                            |
| `npm run test:unit`                 | Run middleware, validator, and security tests               |
| `npm run test:integration`          | Test real authentication and BFF flows against PostgreSQL   |
| `npm run test:e2e`                  | Test admin login in a browser with Playwright               |
| `npm run verify`                    | Lint, unit test, and regenerate Swagger                     |
| `npm run db:doctor`                 | Verify database identity and connection                     |
| `npm run db:generate`               | Generate the Prisma client                                  |
| `npm run db:migrate -- --name name` | Create a development migration                              |
| `npm run db:deploy`                 | Apply committed migrations                                  |
| `npm run db:seed`                   | Idempotently seed RBAC and administrator data               |
| `npm run db:studio`                 | Open Prisma Studio                                          |

Integration and browser tests use the configured local database. Seed it first. Use a separate database in automated CI when test isolation matters.

## Docker and Podman

Run the complete stack:

```bash
docker compose up --build -d
docker compose ps
```

Podman equivalent:

```bash
podman compose up --build -d
podman compose ps
```

The API waits for the PostgreSQL health check, applies committed migrations, runs the idempotent seed, and starts as the non-root `node` user. PostgreSQL and uploads use separate named volumes.

Stop without deleting data:

```bash
docker compose down
```

View logs:

```bash
docker compose logs -f api
```

## Production deployment

1. Provision PostgreSQL and configure a secret `DATABASE_URL`.
2. Generate a random `JWT_SECRET` with at least 32 characters.
3. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, and the public HTTPS origin in `CORS_ORIGINS`.
4. Build and publish the Docker image.
5. Apply `npm run db:deploy` as a release step.
6. Start the API with `npm start` behind an HTTPS reverse proxy.
7. Configure liveness at `/api/health` and readiness at `/api/ready`.
8. Send structured logs to the platform log collector.
9. Replace local public uploads when the project stores private or important files.
10. Back up PostgreSQL and test restoration.

Never run `prisma migrate dev` in production. It creates migrations and needs development privileges. Production applies reviewed migrations with `prisma migrate deploy`.

## Project structure

```text
BedrockNodeRbacAPI/
|-- prisma/
|   |-- migrations/
|   |-- schema.prisma
|   `-- seed.js
|-- scripts/
|   `-- db_doctor.js
|-- src/
|   |-- admin/
|   |-- config/
|   |-- constants/
|   |-- controllers/
|   |-- db/
|   |-- docs/
|   |-- generated/
|   |-- middlewares/
|   |-- routes/
|   |-- services/
|   |-- uploads/
|   |-- utils/
|   |-- validators/
|   |-- app.js
|   `-- server.js
|-- tests/
|   |-- e2e/
|   |-- integration/
|   `-- unit/
|-- .env.example
|-- CONTRIBUTING.md
|-- compose.yaml
|-- Dockerfile
|-- eslint.config.js
|-- playwright.config.js
|-- prisma.config.js
`-- swagger_setup.js
```

Multiword source files use underscores, such as `auth_controller.js` and `validate_middleware.js`. Generated Prisma files retain the generator's own names.

## Safe extension pattern

For a student resource such as `Course`, add it in this order:

1. Add the Prisma model and migration.
2. Add permissions such as `course:read`, `course:create`, and `course:update` to `src/constants/access.js`.
3. Add a strict Zod validator.
4. Add service functions for database work.
5. Add small controllers for HTTP responses.
6. Add routes with authentication and exact permission middleware.
7. Add audit events for administrative mutations.
8. Generate Swagger.
9. Add unit and integration tests.

Do not put passwords, secret keys, database URLs, or refresh tokens in logs, API errors, Git commits, or audit metadata.

## Contributing

Contributions are welcome and appreciated. For development setup and contribution guidelines, see [CONTRIBUTING.md](CONTRIBUTING.md).
