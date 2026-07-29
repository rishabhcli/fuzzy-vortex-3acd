import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const DEFAULT_MIGRATIONS_FOLDER = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../drizzle",
);

/**
 * Drops and recreates the public schema, then reapplies every migration.
 * Used by local dev reset, the eval harness, and Playwright's global setup -
 * anywhere a fully deterministic starting state is required. Never used
 * against a real deployment.
 */
export async function resetDatabase(options?: {
  connectionString?: string;
  migrationsFolder?: string;
}): Promise<void> {
  const connectionString =
    options?.connectionString ??
    process.env.DATABASE_URL ??
    "postgres://scopesignal:scopesignal@127.0.0.1:15410/scopesignal";
  const sql = postgres(connectionString, { max: 1 });
  try {
    await sql`DROP SCHEMA IF EXISTS drizzle CASCADE`;
    await sql`DROP SCHEMA IF EXISTS public CASCADE`;
    await sql`CREATE SCHEMA public`;
    await migrate(drizzle(sql), {
      migrationsFolder: options?.migrationsFolder ?? DEFAULT_MIGRATIONS_FOLDER,
    });
  } finally {
    await sql.end();
  }
}
