import { defineConfig, devices } from "@playwright/test";

import { TEST_DATABASE_URL } from "./tests/support/guard";

const PORT = 3100;
export const BASE_URL = `http://localhost:${PORT}`;

// The test process talks to the same throwaway database as the server under test.
process.env.DATABASE_URL = TEST_DATABASE_URL;

/**
 * The app runs as a production build against `tsipita_test`, with the test
 * payment double and no messaging credentials: nothing leaves this machine,
 * nobody is messaged and no card is charged.
 */
const serverEnv: Record<string, string> = {
  DATABASE_URL: TEST_DATABASE_URL,
  NEXT_PUBLIC_SITE_URL: BASE_URL,
  PAYMENT_PROVIDER: "test",
  ALLOW_TEST_PAYMENTS: "1",
  VERCEL_ENV: "development",
  TEST_PAYMENT_SECRET: "e2e-local-test-payment-secret",
  CRON_SECRET: "e2e-local-cron-secret-0123456789",
  ADMIN_EMAIL: "",
  ADMIN_PASSWORD: "",
  RESEND_API_KEY: "",
  ORDER_FROM_EMAIL: "",
  ORDER_NOTIFICATION_EMAIL: "",
  WHATSAPP_ACCESS_TOKEN: "",
  WHATSAPP_PHONE_NUMBER_ID: "",
  PAYPLUS_API_KEY: "",
  PAYPLUS_SECRET_KEY: "",
};

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // One shared database: scenarios run one after another and each starts from a clean state.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "he-IL",
    timezoneId: "Asia/Jerusalem",
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: process.env.E2E_SKIP_BUILD
      ? `npx next start -p ${PORT}`
      : `(npx next build || npx next build) && npx next start -p ${PORT}`,
    url: `${BASE_URL}/robots.txt`,
    env: serverEnv,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
