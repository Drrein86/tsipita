/**
 * Clears the orders written by the automated tests out of the local datastore,
 * so the owner starts with an empty orders board.
 *
 *   node scripts/reset-orders.mjs
 */

import { readFile, writeFile } from "node:fs/promises";

const file = ".data/db.json";

const db = JSON.parse(await readFile(file, "utf8"));
const before = db.orders.length;

/* References are derived from the highest existing one, so emptying the list
   restarts the numbering at TS-1001. */
db.orders = [];

await writeFile(file, `${JSON.stringify(db, null, 2)}\n`, "utf8");
console.log(`Removed ${before} order(s). The next reference will be TS-1001.`);
