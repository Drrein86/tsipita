import { execSync } from "node:child_process";

import { assertTestDatabase, TEST_DATABASE_URL } from "./guard";

/** Brings the test database to the current migrations and seeds the menu once per run. */
export default function setup() {
  assertTestDatabase(TEST_DATABASE_URL);
  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("node --import tsx prisma/seed.mts", { env, stdio: "pipe" });
}
