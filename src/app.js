import { randomUUID } from "node:crypto";
import { account_router } from "./routes/account_routes.js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookie_parser from "cookie-parser";
import cors from "cors";
import express from "express";
import rate_limit from "express-rate-limit";
import helmet from "helmet";
import pino_http from "pino-http";
import swagger_ui from "swagger-ui-express";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { permissions } from "./constants/access.js";
import { prisma } from "./db/prisma.js";
import {
  authenticate,
  authenticate_bff,
  require_password_change_complete,
} from "./middlewares/auth_middleware.js";
import { requirePermission } from "./middlewares/authorization_middleware.js";
import { require_csrf } from "./middlewares/csrf_middleware.js";
import { error_handler, not_found } from "./middlewares/error_middleware.js";
import { admin_router } from "./routes/admin_routes.js";
import { auth_router } from "./routes/auth_routes.js";
import { bff_auth_router } from "./routes/bff_auth_routes.js";
import { upload_router } from "./routes/upload_routes.js";
import { user_router } from "./routes/user_routes.js";

const current_file = fileURLToPath(import.meta.url);
const dir_path = path.dirname(current_file);
const admin_path = path.join(dir_path, "admin");
const swagger_document = JSON.parse(
  readFileSync(path.join(dir_path, "docs", "swagger_output.json"), "utf8"),
);

const auth_limiter = rate_limit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler(req, res, next, options) {
    res.status(options.statusCode).json({
      success: false,
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many authentication attempts. Try again later.",
      requestId: req.id,
    });
  },
});

const admin_security_headers = helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", "data:"],
    connectSrc: ["'self'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    frameAncestors: ["'none'"],
  },
});

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", env.TRUST_PROXY);
app.use(
  pino_http({
    logger,
    genReqId: (req, res) => {
      const id = req.headers["x-request-id"] || randomUUID();
      res.setHeader("x-request-id", id);
      return id;
    },
  }),
);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.CORS_ORIGINS.includes(origin))
        return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  }),
);
app.use(cookie_parser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(path.join(dir_path, "uploads")));

if (env.ENABLE_API_DOCS) {
  app.use("/api-docs", swagger_ui.serve, swagger_ui.setup(swagger_document));
}

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, message: "Bedrock API is healthy" });
});

app.get("/api/ready", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.status(200).json({ success: true, message: "Bedrock API is ready" });
});

app.use("/api/auth/login", auth_limiter);
app.use("/api/auth/register", auth_limiter);
app.use("/api/auth", auth_router);
app.use(
  "/api/admin",
  authenticate,
  require_password_change_complete,
  requirePermission(permissions.admin_access),
  admin_router,
);
app.use("/api/users", user_router);
app.use("/api/accounts", account_router);
app.use("/api/uploads", upload_router);

app.use("/bff/auth/login", auth_limiter);
app.use("/bff/auth", bff_auth_router);
app.use(
  "/bff",
  authenticate_bff,
  require_password_change_complete,
  requirePermission(permissions.admin_access),
  require_csrf,
  admin_router,
);

app.use("/admin", admin_security_headers, express.static(admin_path));
app.get("/admin/{*path}", admin_security_headers, (req, res) => {
  res.sendFile(path.join(admin_path, "index.html"));
});

app.use(not_found);
app.use(error_handler);
