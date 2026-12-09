import type { Request } from "express";

// Express 5 types params as string | string[] (wildcards), so narrow to string here.
export function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string") {
    // Typo in our route definition, so a 500.
    throw new Error(`Route parameter :${name} is missing`);
  }
  return value;
}
