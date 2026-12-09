import { z } from "zod";

const title = z.string().trim().min(1, "Title is required").max(200, "Title is too long");
// An empty description is stored as null, not "".
const description = z
  .string()
  .trim()
  .max(5000, "Description is too long")
  .transform((value) => value || null)
  .nullable();
const priority = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
// Date only, as sent by <input type="date">.
const dueDate = z.iso.date("Use a date like 2026-12-31").nullable();
const assigneeId = z.string().min(1).nullable();

export const createTaskSchema = z.object({
  columnId: z.string().min(1, "Column is required"),
  title,
  description: description.optional(),
  priority: priority.optional(),
  dueDate: dueDate.optional(),
  assigneeId: assigneeId.optional(),
});

// Moving goes through moveTaskSchema, not here.
export const updateTaskSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    priority: priority.optional(),
    dueDate: dueDate.optional(),
    assigneeId: assigneeId.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, "Nothing to update");

// afterId null means top of the column.
export const moveTaskSchema = z.object({
  columnId: z.string().min(1),
  afterId: z.string().min(1).nullable(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
