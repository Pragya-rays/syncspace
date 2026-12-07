// Teaches TypeScript about the extra fields our middleware puts on requests.
import type { Role } from "../generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      // Set by requireAuth (middleware/require-auth.ts) after checking the access token.
      userId?: string;
      // Set by requirePermission (middleware/require-permission.ts): the logged-in
      // user's membership in the workspace named in the URL.
      membership?: { workspaceId: string; role: Role };
    }
  }
}
