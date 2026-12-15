import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const lib = fileURLToPath(new URL("packages/expense-core/src/index.ts", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@expense-tracker/expense-core": lib } },
  test: {
    env: { LOG_LEVEL: "silent" },
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"] },
      },
      {
        extends: true,
        test: { name: "lib", include: ["packages/*/tests/**/*.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["tests/integration/**/*.test.ts", "tests/e2e/**/*.test.ts"],
          globalSetup: ["tests/setup/db.ts"],
          testTimeout: 20_000,
          hookTimeout: 60_000,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "packages/*/src/**/*.ts"],
      exclude: ["src/db/seed.ts", "src/db/seed-data.ts", "src/server.ts"],
      reporter: ["text-summary", "text", "html"],
      thresholds: {
        branches: 85,
        "packages/expense-core/src/**/*.ts": { branches: 100, lines: 100 },
        "src/db/errors.ts": { branches: 100, lines: 100 },
      },
    },
  },
});
