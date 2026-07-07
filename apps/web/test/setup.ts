// Runs before any test imports application modules: force the embedded
// in-memory database and a deterministic auth secret.
(process.env as Record<string, string>).NODE_ENV = "test";
delete process.env.DATABASE_URL;
process.env.BETTER_AUTH_SECRET = "test-only-secret-not-for-production";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
