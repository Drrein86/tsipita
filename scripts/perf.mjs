/**
 * Measures the production build in a real browser: transferred bytes, Largest
 * Contentful Paint and layout shift, on a desktop connection and on a throttled
 * mobile profile. These are real measurements from this machine, not a
 * Lighthouse score.
 *
 *   npm run build && npx next start   (in another terminal)
 *   node scripts/perf.mjs [baseUrl]
 */

import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const PATHS = ["/", "/menu", "/cart", "/checkout"];

const PROFILES = [
  {
    name: "desktop (unthrottled)",
    viewport: { width: 1440, height: 900 },
    cpu: 1,
    network: null,
  },
  {
    name: "mobile (4x CPU, ~1.6Mbps/150ms)",
    viewport: { width: 390, height: 844 },
    cpu: 4,
    network: {
      offline: false,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
      latency: 150,
    },
  },
];

const browser = await chromium.launch();
const rows = [];

for (const profile of PROFILES) {
  for (const path of PATHS) {
    const context = await browser.newContext({
      viewport: profile.viewport,
      locale: "he-IL",
      isMobile: profile.viewport.width < 500,
      hasTouch: profile.viewport.width < 500,
    });
    const page = await context.newPage();

    let transferred = 0;
    let requests = 0;
    page.on("response", async (response) => {
      requests += 1;
      const length = response.headers()["content-length"];
      if (length) transferred += Number(length);
    });

    const session = await context.newCDPSession(page);
    await session.send("Network.enable");
    if (profile.network) {
      await session.send("Network.emulateNetworkConditions", profile.network);
    }
    if (profile.cpu > 1) {
      await session.send("Emulation.setCPUThrottlingRate", {
        rate: profile.cpu,
      });
    }

    await page.addInitScript(() => {
      window.__lcp = 0;
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });

    const started = Date.now();
    await page.goto(`${base}${path}`, { waitUntil: "load" });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(600);

    const metrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const paint = performance
        .getEntriesByType("paint")
        .find((entry) => entry.name === "first-contentful-paint");
      return {
        lcp: Math.round(window.__lcp),
        cls: Number(window.__cls.toFixed(4)),
        fcp: Math.round(paint?.startTime ?? 0),
        domContentLoaded: Math.round(nav?.domContentLoadedEventEnd ?? 0),
        resources: performance
          .getEntriesByType("resource")
          .reduce((sum, entry) => sum + (entry.encodedBodySize || 0), 0),
      };
    });

    rows.push({
      profile: profile.name,
      path,
      fcp: metrics.fcp,
      lcp: metrics.lcp,
      cls: metrics.cls,
      dcl: metrics.domContentLoaded,
      kb: Math.round((metrics.resources || transferred) / 1024),
      requests,
      wall: Date.now() - started,
    });

    await context.close();
  }
}

await browser.close();

console.log(
  "\nReal measurements on this machine against `next start`. Not a Lighthouse score.\n",
);
for (const profile of PROFILES) {
  console.log(profile.name);
  console.log(
    "  path        FCP     LCP     CLS      DCL    bytes    requests",
  );
  for (const row of rows.filter((item) => item.profile === profile.name)) {
    console.log(
      `  ${row.path.padEnd(11)} ${`${row.fcp}ms`.padEnd(7)} ${`${row.lcp}ms`.padEnd(7)} ${String(row.cls).padEnd(8)} ${`${row.dcl}ms`.padEnd(6)} ${`${row.kb}KB`.padEnd(8)} ${row.requests}`,
    );
  }
  console.log("");
}
