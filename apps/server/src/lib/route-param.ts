import type { Request } from "express";

/**
 * Reads a named route parameter (the `:userId` in "/members/:userId") as a string.
 * Express 5's types say a parameter can also be a string[] (that only happens with
 * wildcards like "/*path"), so TypeScript won't let us pass req.params.x straight
 * into a function that wants a string.
 */
export function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string") {
    // Our route definition is wrong (typo in the name?): a bug on our side → 500.
    throw new Error(`Route parameter :${name} is missing`);
  }
  return value;
}
