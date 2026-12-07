import { z } from "zod";

// Normalize first (trim spaces, lowercase), THEN check the format.
// "  Alice@Example.com " becomes "alice@example.com", so the same person can't
// register twice with different capitalization. Exported: invites reuse it.
export const email = z.string().trim().toLowerCase().pipe(z.email("Invalid email address"));

// bcrypt only looks at the first 72 BYTES of a password and silently ignores the rest.
// Emoji and accented letters take several bytes each, so we count bytes, not characters.
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((p) => Buffer.byteLength(p, "utf8") <= 72, "Password is too long");

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50, "Name is too long"),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  // No length rules on login: just check the password matches.
  password: z.string().min(1, "Password is required"),
});

// TypeScript types generated FROM the schemas: one source of truth.
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
