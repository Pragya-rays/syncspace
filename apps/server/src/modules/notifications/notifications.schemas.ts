import { z } from "zod";

export const markReadSchema = z.object({
  // Leave it out to mark every notification read.
  ids: z.array(z.string().min(1)).max(100).optional(),
});

export type MarkReadInput = z.infer<typeof markReadSchema>;
