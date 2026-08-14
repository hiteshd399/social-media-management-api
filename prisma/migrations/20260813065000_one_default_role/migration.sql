-- Keep public registration deterministic by allowing one default role.
CREATE UNIQUE INDEX "roles_single_default_idx"
ON "roles" ("is_default")
WHERE "is_default" = true;
