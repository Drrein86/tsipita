#!/usr/bin/env node
/**
 * Real PostgreSQL for local development and tests, without Docker.
 *
 *   node scripts/local-db.mjs            # starts on 54329 and stays up
 *   node scripts/local-db.mjs --reset    # wipes .data/pg first
 *
 * Connection string: postgresql://tsipita:tsipita@127.0.0.1:54329/tsipita
 * Test database:     postgresql://tsipita:tsipita@127.0.0.1:54329/tsipita_test
 */
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

import EmbeddedPostgres from "embedded-postgres";

const port = Number(process.env.LOCAL_PG_PORT ?? 54329);
const dir = path.resolve(process.env.LOCAL_PG_DIR ?? ".data/pg");

if (process.argv.includes("--reset") && existsSync(dir)) {
  rmSync(dir, { recursive: true, force: true });
}

const fresh = !existsSync(path.join(dir, "PG_VERSION"));
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "tsipita",
  password: "tsipita",
  port,
  persistent: true,
  onLog: () => undefined,
});

if (fresh) await pg.initialise();
await pg.start();

for (const name of ["tsipita", "tsipita_test"]) {
  try {
    await pg.createDatabase(name);
  } catch {
    // already exists
  }
}

console.log(`[local-db] PostgreSQL ready on 127.0.0.1:${port} (databases: tsipita, tsipita_test)`);

const stop = async () => {
  await pg.stop().catch(() => undefined);
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

if (process.argv.includes("--once")) {
  await stop();
}
