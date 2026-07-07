import { getDb } from "../src/db";
import { getAuth } from "../src/lib/auth";
import { seedFirstRun } from "../src/db/seed";

async function main() {
  const adminName = process.env.SEED_ADMIN_NAME;
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminName || !adminEmail || !adminPassword) {
    throw new Error(
      "Seed aborted: set SEED_ADMIN_NAME, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD " +
        "(e.g. in apps/web/.env) so the first admin account can be created.",
    );
  }

  const db = await getDb();
  const auth = await getAuth();
  await seedFirstRun(db, auth, {
    name: adminName,
    email: adminEmail,
    password: adminPassword,
  });
  console.info(`Seed complete: settings row present, admin ${adminEmail} ready.`);
}

main().then(
  () => process.exit(0),
  (seedError) => {
    console.error(seedError);
    process.exit(1);
  },
);
