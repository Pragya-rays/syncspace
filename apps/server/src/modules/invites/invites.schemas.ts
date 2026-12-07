import { z } from "zod";
import { email } from "../auth/auth.schemas.js";
import { assignableRole } from "../workspaces/workspaces.schemas.js";

export const createInviteSchema = z.object({
  email, // same normalization as register, so the emails can be compared on accept
  role: assignableRole.default("MEMBER"),
});

export type CreateInviteInput = z.infer<typeof createInviteSchema>;
