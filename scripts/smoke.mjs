/**
 * Route smoke test. Checks status codes and that key Hebrew copy actually
 * reaches the HTML, so a silent render failure can't pass as a 200.
 *
 *   node scripts/smoke.mjs [baseUrl]
 */

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

/** @type {{path: string, expect: number, contains?: string[], redirectTo?: string}[]} */
const checks = [
  {
    path: "/",
    expect: 200,
    contains: ["ציפיתה", "לטעם שלא ציפיתה", "המנות שלנו", "שניצל", "אנטריקוט"],
  },
  {
    path: "/menu",
    expect: 200,
    contains: ["התפריט המלא", "סביח", "תוספות בצד", "בקבוק גדול"],
  },
  { path: "/cart", expect: 200, contains: ["סל הקניות"] },
  { path: "/checkout", expect: 200, contains: ["השלמת ההזמנה"] },
  { path: "/order/confirmed", expect: 200 },
  { path: "/admin", expect: 307, redirectTo: "/admin/login" },
  { path: "/admin/orders", expect: 307, redirectTo: "/admin/login" },
  { path: "/admin/menu", expect: 307, redirectTo: "/admin/login" },
  { path: "/admin/settings", expect: 307, redirectTo: "/admin/login" },
  { path: "/admin/login", expect: 200, contains: ["כניסת מנהל"] },
  { path: "/sitemap.xml", expect: 200, contains: ["/menu"] },
  { path: "/robots.txt", expect: 200, contains: ["Disallow: /admin"] },
  { path: "/icon.svg", expect: 200 },
  { path: "/images/hero-sandwich.jpg", expect: 200 },
  { path: "/no-such-page", expect: 404, contains: ["הדף הזה לא קיים"] },
];

let failures = 0;

for (const check of checks) {
  const url = `${base}${check.path}`;
  let status = 0;
  let body = "";
  let location = null;

  try {
    const response = await fetch(url, { redirect: "manual" });
    status = response.status;
    location = response.headers.get("location");
    body = await response.text();
  } catch (error) {
    console.log(`FAIL  ${check.path} — request error: ${error.message}`);
    failures += 1;
    continue;
  }

  const problems = [];
  if (status !== check.expect) {
    problems.push(`status ${status}, expected ${check.expect}`);
  }
  if (check.redirectTo && !(location ?? "").includes(check.redirectTo)) {
    problems.push(`redirect "${location}", expected "${check.redirectTo}"`);
  }
  for (const needle of check.contains ?? []) {
    if (!body.includes(needle)) problems.push(`missing text "${needle}"`);
  }

  if (problems.length === 0) {
    console.log(`ok    ${check.path} (${status})`);
  } else {
    console.log(`FAIL  ${check.path} — ${problems.join("; ")}`);
    failures += 1;
  }
}

console.log(
  failures === 0
    ? `\nAll ${checks.length} route checks passed.`
    : `\n${failures} of ${checks.length} route checks failed.`,
);
process.exit(failures === 0 ? 0 : 1);
