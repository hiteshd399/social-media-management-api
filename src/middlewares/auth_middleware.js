import { prisma } from "../db/prisma.js";
import { cookie_names } from "../utils/cookies.js";
import { HttpError } from "../utils/http_error.js";
import { verify_access_token } from "../utils/security.js";
import { to_access_user, user_access_select } from "../utils/user_access.js";

const load_session = async (token) => {
  const payload = verify_access_token(token);
  const session = await prisma.session.findUnique({
    where: { id: payload.session_id },
    include: { user: { select: user_access_select } },
  });

  if (
    !session ||
    session.userId !== payload.user_id ||
    session.revokedAt ||
    session.expiresAt <= new Date()
  ) {
    throw new HttpError(
      401,
      "SESSION_INVALID",
      "The session is no longer active",
    );
  }

  if (session.user.status === "SUSPENDED") {
    throw new HttpError(403, "ACCOUNT_SUSPENDED", "This account is suspended");
  }

  if (session.user.status === "ARCHIVED") {
    throw new HttpError(403, "ACCOUNT_ARCHIVED", "This account is archived");
  }

  return {
    session,
    user: to_access_user(session.user),
  };
};

const attach_authentication = async (req, token, source) => {
  const { session, user } = await load_session(token);

  req.user = user;
  req.auth = {
    source,
    session_id: session.id,
    csrf_token_hash: session.csrfTokenHash,
  };
};

export const authenticate = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    throw new HttpError(
      401,
      "AUTHENTICATION_REQUIRED",
      "Authentication required",
    );
  }

  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new HttpError(
      401,
      "INVALID_AUTHORIZATION_HEADER",
      "Use Authorization: Bearer <token>",
    );
  }

  await attach_authentication(req, token, "bearer");
  next();
};

export const authenticate_bff = async (req, res, next) => {
  const token = req.cookies?.[cookie_names.access];

  if (!token) {
    throw new HttpError(
      401,
      "AUTHENTICATION_REQUIRED",
      "Authentication required",
    );
  }

  await attach_authentication(req, token, "cookie");
  next();
};

export const require_password_change_complete = (req, res, next) => {
  if (req.user.mustChangePassword) {
    throw new HttpError(
      403,
      "PASSWORD_CHANGE_REQUIRED",
      "Change your temporary password before continuing",
    );
  }

  next();
};
