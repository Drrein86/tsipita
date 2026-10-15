/**
 * Reports every layout shift on a page, with the element that moved, so a CLS
 * number from scripts/perf.mjs can be traced to a cause.
 *
 *   node scripts/cls-probe.mjs <url> [mobile]
 */

import { chromium } from "playwright";

const url = process.argv[2] ?? "http://localhost:3000/";
const mobile = process.argv[3] === "mobile";

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  isMobile: mobile,
  hasTouch: mobile,
  locale: "he-IL",
});
const page = await context.newPage();

const session = await context.newCDPSession(page);
await session.send("Network.enable");
if (mobile) {
  await session.send("Network.emulateNetworkConditions", {
    offline: false,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
    latency: 150,
  });
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

await page.addInitScript(() => {
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      for (const source of entry.sources) {
        const node = source.node;
        const owner = node?.parentElement ?? node;
        window.__shifts.push({
          t: Math.round(entry.startTime),
          value: Number(entry.value.toFixed(4)),
          tag: node?.tagName,
          owner: owner?.tagName,
          cls: owner?.className?.toString?.().slice(0, 100),
          text: owner?.innerText?.replace(/\s+/g, " ").slice(0, 50),
          from: `${Math.round(source.previousRect.x)},${Math.round(source.previousRect.y)} ${Math.round(source.previousRect.width)}x${Math.round(source.previousRect.height)}`,
          to: `${Math.round(source.currentRect.x)},${Math.round(source.currentRect.y)} ${Math.round(source.currentRect.width)}x${Math.round(source.currentRect.height)}`,
        });
      }
    }
  }).observe({ type: "layout-shift", buffered: true });
});

await page.goto(url, { waitUntil: "load" });
await page.waitForLoadState("networkidle");
await page.waitForTimeout(1000);

const shifts = await page.evaluate(() => window.__shifts);
const total = shifts.reduce((sum, shift) => sum + shift.value, 0);

console.log(`${url} ${mobile ? "(mobile, throttled)" : "(desktop)"}`);
console.log(`CLS ${total.toFixed(4)} from ${shifts.length} source(s)\n`);
for (const shift of shifts) console.log(JSON.stringify(shift));

await browser.close();
