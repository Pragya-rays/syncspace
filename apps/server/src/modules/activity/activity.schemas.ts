import { z } from "zod";

// Shared by the activity feed and notifications: newest first, PAGE_SIZE at a time.
// `before` is the id of the last item you already have; leave it out for the newest page.
export const pageQuerySchema = z.object({
  before: z.string().min(1).optional(),
});

export const activityQuerySchema = pageQuerySchema.extend({
  // Only this board's entries; leave it out for the whole workspace.
  boardId: z.string().min(1).optional(),
});

export type ActivityQuery = z.infer<typeof activityQuerySchema>;

export const PAGE_SIZE = 30;
