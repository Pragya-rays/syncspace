import bcrypt from "bcryptjs";
import { env } from "../config/env.js";

// Minimum cost in tests only, to keep the suite fast. Don't lower the production value.
const SALT_ROUNDS = env.NODE_ENV === "test" ? 4 : 12;

// Compared against for unknown emails so they take as long as a wrong password.
export const DUMMY_HASH = bcrypt.hashSync("no-such-user-dummy-password", SALT_ROUNDS);

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
