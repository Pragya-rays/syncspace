// Teaches TypeScript that Express requests can carry a `userId`.
// requireAuth (middleware/require-auth.ts) sets it after checking the access token.
export {};

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}
