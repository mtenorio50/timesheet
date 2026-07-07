import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "Migration aborted: DATABASE_URL is not set. Point it at your Neon database " +
        "(local PGlite dev applies migrations automatically and does not need this script).",
    );
  }
  const db = drizzle(neon(databaseUrl));
  await migrate(db, {
    migrationsFolder: path.join(process.cwd(), "drizzle"),
  });
  console.info("Migrations applied.");
}

main().then(
  () => process.exit(0),
  (migrationError) => {
    console.error(migrationError);
    process.exit(1);
  },
);
