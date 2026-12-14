import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: { LOG_LEVEL: "silent" },
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"] },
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
      include: ["src/**/*.ts"],
      exclude: ["src/db/seed.ts", "src/db/seed-data.ts", "src/server.ts"],
      reporter: ["text-summary", "text", "html"],
      thresholds: {
        branches: 85,
        "src/modules/expenses/expense-rules.ts": { branches: 100, lines: 100 },
        "src/db/errors.ts": { branches: 100, lines: 100 },
      },
    },
  },
});
