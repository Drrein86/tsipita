/**
 * Starts the production server, runs one or more test scripts against it and
 * shuts it down again.
 *
 *   node scripts/with-server.mjs scripts/e2e.mjs scripts/perf.mjs
 */

import { spawn } from "node:child_process";

const PORT = 3100;
const base = `http://localhost:${PORT}`;
const scripts = process.argv.slice(2);

const server = spawn("npx", ["next", "start", "-p", String(PORT)], {
  shell: true,
  stdio: ["ignore", "pipe", "pipe"],
});
server.stderr.on("data", (chunk) => process.stderr.write(chunk));

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("server did not start")), 60000);
  server.on("exit", (code) => {
    clearTimeout(timer);
    reject(new Error(`server exited early (${code}); is port ${PORT} taken?`));
  });
  server.stdout.on("data", (chunk) => {
    if (String(chunk).includes("Ready")) {
      clearTimeout(timer);
      resolve();
    }
  });
});

function run(script) {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      ["--env-file-if-exists=.env.local", script, base],
      { stdio: "inherit" },
    );
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

let failed = 0;
for (const script of scripts) {
  console.log(`\n### ${script}`);
  if ((await run(script)) !== 0) failed += 1;
}

/* Wait for the kill to finish: exiting first leaves `next start` orphaned,
   still serving a build that the next `next build` will replace. */
await new Promise((resolve) => {
  const killer =
    process.platform === "win32"
      ? spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" })
      : (server.kill("SIGTERM"), null);
  if (killer) killer.on("exit", resolve);
  else server.on("exit", resolve);
});

process.exit(failed === 0 ? 0 : 1);
