import { cookie_names } from "../utils/cookies.js";
import { HttpError } from "../utils/http_error.js";
import { token_hash_matches } from "../utils/security.js";

const safe_methods = new Set(["GET", "HEAD", "OPTIONS"]);

export const require_csrf = (req, res, next) => {
  if (safe_methods.has(req.method)) {
    return next();
  }

  const header_token = req.get("x-csrf-token");
  const cookie_token = req.cookies?.[cookie_names.csrf];
  const expected_hash = req.auth?.csrf_token_hash;

  if (
    !header_token ||
    !cookie_token ||
    header_token !== cookie_token ||
    !expected_hash ||
    !token_hash_matches(header_token, expected_hash)
  ) {
    throw new HttpError(403, "CSRF_TOKEN_INVALID", "Invalid CSRF token");
  }

  next();
};
