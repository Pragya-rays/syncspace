import { z } from "zod";

// Used for adding and editing.
export const commentSchema = z.object({
  body: z.string().trim().min(1, "Comment can't be empty").max(2000, "Comment is too long"),
});

export type CommentInput = z.infer<typeof commentSchema>;
