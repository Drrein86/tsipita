process.env.DATABASE_URL ||= "postgresql://tsipita:tsipita@127.0.0.1:5432/tsipita";

import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["prisma", "generate"], {
  stdio: "inherit",
  shell: true,
  env: process.env,
});

process.exit(result.status ?? 1);
