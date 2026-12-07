import bcrypt from "bcryptjs";
import { env } from "../config/env.js";

// Cost factor: bcrypt runs 2^12 = 4096 rounds of work. Slow on purpose
// (~200 ms) so an attacker with a stolen database can't try billions of guesses.
// Tests use the minimum (4) so the suite doesn't spend seconds hashing.
// Never lower it in production: it's the whole point of bcrypt.
const SALT_ROUNDS = env.NODE_ENV === "test" ? 4 : 12;

// A real bcrypt hash of a password nobody will ever type. Used by login when the
// email doesn't exist, so that case takes as long as a wrong password does.
// (Computed once when the server starts.)
export const DUMMY_HASH = bcrypt.hashSync("no-such-user-dummy-password", SALT_ROUNDS);

export function hashPassword(plain: string): Promise<string> {
  // bcrypt generates a random salt and stores it INSIDE the resulting hash string.
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  // Reads the salt and cost from `hash`, hashes `plain` the same way, compares.
  return bcrypt.compare(plain, hash);
}
