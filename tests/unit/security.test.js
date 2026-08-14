import assert from "node:assert/strict";
import test from "node:test";
import {
  create_refresh_token,
  duration_to_ms,
  hash_token,
  parse_refresh_token,
  token_hash_matches,
} from "../../src/utils/security.js";

test("opaque refresh tokens carry a session identifier", () => {
  const session_id = "47b083a9-5370-46b9-a985-fe59c0aa1d14";
  const token = create_refresh_token(session_id);

  assert.equal(parse_refresh_token(token).session_id, session_id);
  assert.equal(token_hash_matches(token, hash_token(token)), true);
  assert.equal(token_hash_matches(`${token}x`, hash_token(token)), false);
});

test("duration strings convert to milliseconds", () => {
  assert.equal(duration_to_ms("15m"), 900_000);
  assert.equal(duration_to_ms("2h"), 7_200_000);
});
