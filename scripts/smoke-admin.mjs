/**
 * Admin access control test. Signs a session cookie with the real secret and
 * checks that a valid one opens every admin screen while a forged, expired or
 * missing one does not.
 *
 *   node --env-file=.env.local scripts/smoke-admin.mjs [baseUrl]
 */

import { createHmac, randomUUID } from "node:crypto";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const secret = process.env.ADMIN_SESSION_SECRET;

if (!secret) {
  console.log("FAIL  ADMIN_SESSION_SECRET is not set in the environment");
  process.exit(1);
}

const sign = (payload, key) =>
  createHmac("sha256", key).update(payload).digest("base64url");

function token({ expiresInSeconds = 3600, key = secret } = {}) {
  const payload = `${randomUUID()}.${Math.floor(Date.now() / 1000) + expiresInSeconds}`;
  return `${payload}.${sign(payload, key)}`;
}

const ADMIN_PATHS = [
  "/admin",
  "/admin/orders",
  "/admin/menu",
  "/admin/addons",
  "/admin/meals",
  "/admin/promotions",
  "/admin/reviews",
  "/admin/settings",
];

let failures = 0;

async function get(path, cookie) {
  const response = await fetch(`${base}${path}`, {
    redirect: "manual",
    headers: cookie ? { cookie: `tsipita_admin=${cookie}` } : {},
  });
  return { status: response.status, body: await response.text() };
}

function check(name, condition, detail) {
  if (condition) {
    console.log(`ok    ${name}`);
  } else {
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
    failures += 1;
  }
}

/* A properly signed session opens the panel. */
const valid = token();
for (const path of ADMIN_PATHS) {
  const { status, body } = await get(path, valid);
  check(
    `signed session reaches ${path}`,
    status === 200 && body.includes("התנתקות"),
    `status ${status}`,
  );
}

/* Everything else must be bounced to the login screen. */
const rejected = [
  ["no cookie", undefined],
  ["forged signature", `${randomUUID()}.${Math.floor(Date.now() / 1000) + 3600}.not-a-real-signature`],
  ["wrong secret", token({ key: "a-different-secret-entirely" })],
  ["expired session", token({ expiresInSeconds: -60 })],
  ["malformed token", "garbage"],
];

for (const [name, cookie] of rejected) {
  const { status } = await get("/admin/settings", cookie);
  check(`${name} is rejected`, status === 307, `status ${status}`);
}

console.log(
  failures === 0
    ? "\nAll admin access checks passed."
    : `\n${failures} admin access checks failed.`,
);
process.exit(failures === 0 ? 0 : 1);
