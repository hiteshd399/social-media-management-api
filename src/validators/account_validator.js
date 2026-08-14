import { z } from "zod";

export const create_account_schema = z.object({
  platform: z.string().min(2).max(32),
  handle: z.string().min(1).max(64),
  clientId: z.string().uuid(),
  managerId: z.string().uuid().optional(),
});

export const update_account_schema = z
  .object({
    handle: z.string().min(1).max(64).optional(),
    managerId: z.string().uuid().nullable().optional(),
    followers: z.coerce.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const account_list_query_schema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  platform: z.string().optional(),
});

export const create_post_schema = z.object({
  caption: z.string().max(2000).optional(),
  mediaUrl: z.string().url().optional(),
  postedAt: z.coerce.date(),
  likes: z.coerce.number().int().min(0).default(0),
  comments: z.coerce.number().int().min(0).default(0),
  reach: z.coerce.number().int().min(0).default(0),
});

export const create_metric_snapshot_schema = z.object({
  date: z.coerce.date(),
  followers: z.coerce.number().int().min(0),
  engagement: z.coerce.number().min(0).max(100).optional(),
});