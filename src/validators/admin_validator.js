import { z } from "zod";
import { email_schema, password_schema } from "./auth_validator.js";

const page_fields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).default(""),
  order: z.enum(["asc", "desc"]).default("desc"),
};

const name_schema = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z][a-z0-9:_-]*$/, {
    message: "Use lowercase letters, numbers, colons, underscores, or hyphens",
  });

export const id_param_schema = z.object({ id: z.uuid() });
export const user_id_param_schema = z.object({ userId: z.uuid() });
export const user_session_param_schema = z.object({
  userId: z.uuid(),
  sessionId: z.uuid(),
});

export const user_list_query_schema = z.object({
  ...page_fields,
  status: z.enum(["ACTIVE", "SUSPENDED", "ARCHIVED"]).optional(),
  role: z.string().trim().max(80).optional(),
  sort: z
    .enum(["name", "email", "status", "createdAt", "lastLoginAt"])
    .default("createdAt"),
});

export const create_user_schema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: email_schema,
    password: password_schema,
    roleIds: z.array(z.uuid()).max(20).default([]),
    status: z.enum(["ACTIVE", "SUSPENDED"]).default("ACTIVE"),
    mustChangePassword: z.boolean().default(true),
  })
  .strict();

export const update_user_schema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    email: email_schema.optional(),
    avatarUrl: z.url().max(2048).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one user field",
  });

export const update_status_schema = z
  .object({
    status: z.enum(["ACTIVE", "SUSPENDED", "ARCHIVED"]),
  })
  .strict();

export const assign_roles_schema = z
  .object({
    roleIds: z.array(z.uuid()).max(20),
  })
  .strict();

export const reset_password_schema = z
  .object({
    newPassword: password_schema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const role_list_query_schema = z.object({
  ...page_fields,
  sort: z.enum(["name", "createdAt", "updatedAt"]).default("name"),
});

export const create_role_schema = z
  .object({
    name: name_schema,
    description: z.string().trim().max(500).nullable().default(null),
    permissionIds: z.array(z.uuid()).max(200).default([]),
    isDefault: z.boolean().default(false),
  })
  .strict();

export const update_role_schema = z
  .object({
    name: name_schema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    isDefault: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one role field",
  });

export const assign_permissions_schema = z
  .object({
    permissionIds: z.array(z.uuid()).max(200),
  })
  .strict();

export const permission_list_query_schema = z.object({
  ...page_fields,
  sort: z.enum(["name", "createdAt", "updatedAt"]).default("name"),
});

export const create_permission_schema = z
  .object({
    name: name_schema,
    description: z.string().trim().max(500).nullable().default(null),
  })
  .strict();

export const update_permission_schema = z
  .object({
    name: name_schema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one permission field",
  });

export const audit_list_query_schema = z.object({
  ...page_fields,
  action: z.string().trim().max(100).optional(),
  entityType: z.string().trim().max(100).optional(),
  actorUserId: z.uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.literal("createdAt").default("createdAt"),
});
