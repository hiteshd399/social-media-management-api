import { Buffer } from "node:buffer";
import { z } from "zod";

export const email_schema = z
  .string()
  .trim()
  .pipe(z.email("Enter a valid email address"))
  .transform((value) => value.toLowerCase());

export const password_schema = z
  .string()
  .min(8, "Password must contain at least 8 characters")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Password must contain at most 72 UTF-8 bytes",
  });

const confirmed_password = {
  password: password_schema,
  confirmPassword: z.string(),
};

const passwords_match = (data) => data.password === data.confirmPassword;

export const register_schema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: email_schema,
    ...confirmed_password,
  })
  .strict()
  .refine(passwords_match, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .transform(
    ({ confirmPassword: _confirmPassword, ...safe_data }) => safe_data,
  );

export const login_schema = z
  .object({
    email: email_schema,
    password: z.string().min(1, "Password is required"),
  })
  .strict();

export const refresh_schema = z
  .object({
    refreshToken: z.string().min(20),
  })
  .strict();

export const optional_refresh_schema = z
  .object({
    refreshToken: z.string().min(20).optional(),
  })
  .strict();

export const update_profile_schema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    avatarUrl: z.url().max(2048).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one profile field",
  });

export const change_password_schema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: password_schema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const session_param_schema = z.object({
  sessionId: z.uuid(),
});
