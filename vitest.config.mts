import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

import { TEST_DATABASE_URL } from "./tests/support/guard";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": `${root}src`,
      "server-only": `${root}tests/support/empty.ts`,
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          globalSetup: ["tests/support/db-setup.ts"],
          // One database, so one worker and no module reset between files.
          // Vitest 4 removed poolOptions.singleFork; this is the same setting.
          pool: "forks",
          maxWorkers: 1,
          isolate: false,
          testTimeout: 30_000,
          hookTimeout: 180_000,
          env: {
            DATABASE_URL: TEST_DATABASE_URL,
            // Notifications must never reach a real inbox from a test run.
            RESEND_API_KEY: "",
            ORDER_FROM_EMAIL: "",
            ORDER_NOTIFICATION_EMAIL: "",
            WHATSAPP_ACCESS_TOKEN: "",
            PAYMENT_PROVIDER: "test",
            ALLOW_TEST_PAYMENTS: "1",
            TEST_PAYMENT_SECRET: "integration-test-payment-secret",
            VERCEL_ENV: "development",
          },
        },
      },
    ],
  },
});
