import { z } from "zod";
import { templateKeys } from "./workspaces.templates.js";

const workspaceName = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(50, "Name is too long");

export const createWorkspaceSchema = z.object({
  name: workspaceName,
  // Optional: start with a ready-made first board (see workspaces.templates.ts).
  template: z.enum(templateKeys).optional(),
});
export const updateWorkspaceSchema = z.object({ name: workspaceName });

// Roles you can GIVE someone. OWNER is left out on purpose: a workspace has
// exactly one owner (its creator), and nobody can be promoted or invited to it.
export const assignableRole = z.enum(["ADMIN", "MEMBER", "VIEWER"]);

export const updateMemberRoleSchema = z.object({ role: assignableRole });

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type AssignableRole = z.infer<typeof assignableRole>;
