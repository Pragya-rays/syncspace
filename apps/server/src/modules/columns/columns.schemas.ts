import { z } from "zod";

const columnName = z.string().trim().min(1, "Name is required").max(40, "Name is too long");

export const createColumnSchema = z.object({ name: columnName });
export const renameColumnSchema = z.object({ name: columnName });

// afterId null means first.
export const moveColumnSchema = z.object({ afterId: z.string().min(1).nullable() });

export type CreateColumnInput = z.infer<typeof createColumnSchema>;
export type RenameColumnInput = z.infer<typeof renameColumnSchema>;
export type MoveColumnInput = z.infer<typeof moveColumnSchema>;
