import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    // Integration tests share one embedded database per file; keep files serial.
    fileParallelism: false,
    // Embedded Postgres (PGlite WASM) boot + scrypt hashing outrun the defaults.
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
