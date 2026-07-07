import fs from "node:fs";
import path from "node:path";
import { schema } from "./schema";

/**
 * Database seam. One of:
 *  - Neon Postgres over HTTP when DATABASE_URL is set (production / real dev)
 *  - embedded PGlite otherwise: in-memory under tests, a local file for
 *    credential-less local dev (migrations auto-applied)
 * Everything downstream sees the same Drizzle interface.
 */

export type Database = Awaited<ReturnType<typeof createDatabase>>;

async function createDatabase() {
  const neonUrl = process.env.DATABASE_URL;
  if (neonUrl) {
    const { drizzle } = await import("drizzle-orm/neon-http");
    return drizzle(neonUrl, { schema });
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");

  let storage = "memory://";
  if (process.env.NODE_ENV !== "test") {
    const dataDirectory = path.join(process.cwd(), ".data", "pglite");
    fs.mkdirSync(dataDirectory, { recursive: true });
    storage = dataDirectory;
  }
  const embeddedPostgres = new PGlite(storage);
  const db = drizzle(embeddedPostgres, { schema });
  await migrate(db, {
    migrationsFolder: path.join(process.cwd(), "drizzle"),
  });
  return db;
}

let databasePromise: Promise<Database> | undefined;

export function getDb(): Promise<Database> {
  databasePromise ??= createDatabase();
  return databasePromise;
}
