import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "./http_error.js";

export const hash_token = (value) =>
  createHash("sha256").update(value).digest("hex");

export const token_hash_matches = (value, expected_hash) => {
  const actual = Buffer.from(hash_token(value), "hex");
  const expected = Buffer.from(expected_hash, "hex");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

export const create_refresh_token = (session_id) => {
  const secret = randomBytes(48).toString("base64url");
  return `${session_id}.${secret}`;
};

export const parse_refresh_token = (token) => {
  if (typeof token !== "string") {
    throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
  }

  const separator = token.indexOf(".");
  if (separator < 1 || separator === token.length - 1) {
    throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Invalid refresh token");
  }

  return {
    session_id: token.slice(0, separator),
    secret: token.slice(separator + 1),
  };
};

export const create_csrf_token = () => randomBytes(32).toString("base64url");

export const duration_to_ms = (duration) => {
  const match = /^(\d+)([smhd])$/.exec(duration);
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return Number(match[1]) * multipliers[match[2]];
};

export const sign_access_token = ({ user_id, session_id }) =>
  jwt.sign({ sub: user_id, sid: session_id }, env.JWT_SECRET, {
    expiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
    algorithm: "HS256",
  });

export const verify_access_token = (token) => {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (typeof payload === "string" || !payload.sub || !payload.sid) {
      throw new Error("Missing token subject or session");
    }

    return {
      user_id: String(payload.sub),
      session_id: String(payload.sid),
    };
  } catch (error) {
    const code =
      error.name === "TokenExpiredError"
        ? "ACCESS_TOKEN_EXPIRED"
        : "INVALID_ACCESS_TOKEN";
    const message =
      error.name === "TokenExpiredError"
        ? "Access token expired"
        : "Invalid access token";

    throw new HttpError(401, code, message);
  }
};
