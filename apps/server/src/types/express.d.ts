import type { Role } from "../generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      // Set by requireAuth.
      userId?: string;
      // Set by requirePermission.
      membership?: { workspaceId: string; role: Role };
    }
  }
}
