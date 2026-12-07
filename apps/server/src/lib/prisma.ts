import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

// Prisma 7 talks to Postgres through a "driver adapter" (here: node-postgres).
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

// One shared client for the whole app. Creating a new client per request
// would open a new connection pool each time and exhaust the database.
export const prisma = new PrismaClient({ adapter });
