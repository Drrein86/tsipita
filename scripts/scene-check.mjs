import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
const errors = [];

async function check(page, label, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto(`${base}/`, { waitUntil: "load" });
  const result = await page.evaluate(() => {
    const img = document.querySelector('img[alt="המבורגר על האש"]');
    const section = img?.closest("section");
    const style = img ? getComputedStyle(img) : null;
    const rect = img?.getBoundingClientRect();
    const ratio = img && rect.height ? rect.width / rect.height : 0;
    return {
      assembly: Boolean(document.querySelector("[data-scroll-scene], [data-layer]")),
      sectionHeight: section?.offsetHeight ?? 0,
      viewport: window.innerHeight,
      fit: style?.objectFit ?? "",
      maxHeight: style?.maxHeight ?? "",
      gridRows: section ? getComputedStyle(section.querySelector("div.grid, div") ?? section).gridTemplateRows : "",
      complete: Boolean(img && img.complete && img.naturalWidth > 0),
      natural: img ? `${img.naturalWidth}x${img.naturalHeight}` : "",
      ratio: Number(ratio.toFixed(3)),
      expected: img ? Number((img.naturalWidth / img.naturalHeight).toFixed(3)) : 0,
      top: Math.round(rect?.top ?? 0),
      bottom: Math.round(rect?.bottom ?? 0),
      left: Math.round(rect?.left ?? 0),
      right: Math.round(rect?.right ?? 0),
      smoke: Boolean(section?.querySelector(".hero-smoke-up")),
      smokeMotion: section
        ? getComputedStyle(section.querySelector(".hero-smoke-up")).animationName
        : "",
      title: document.querySelector("#hero-title")?.textContent?.trim() ?? "",
      orderBottom: Math.round(
        [...document.querySelectorAll("button")]
          .filter((node) => node.textContent?.includes("בא לי ביס"))
          .map((node) => node.getBoundingClientRect().bottom)
          .find((bottom) => bottom > 0) ?? 0,
      ),
      gridHeight: Math.round(img?.parentElement?.parentElement?.getBoundingClientRect().height ?? 0),
      gridBottom: Math.round(img?.parentElement?.parentElement?.getBoundingClientRect().bottom ?? 0),
    };
  });
  console.log(label, JSON.stringify(result));
  await page.screenshot({ path: `screenshots/${label}-hero.png` });
  return result;
}

const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "he-IL" });
desktop.on("pageerror", (error) => errors.push(String(error)));
const desk = await check(desktop, "desktop", 1440, 900);
await desktop.getByRole("button", { name: "בא לי ביס!" }).click();
await desktop.getByRole("dialog").waitFor({ state: "visible" });
console.log("dialog", (await desktop.getByRole("dialog").innerText()).slice(0, 80).replaceAll("\n", " | "));
await desktop.getByRole("button", { name: "סגירה וחזרה לתפריט" }).click();
await desktop.getByRole("dialog").waitFor({ state: "hidden" });
await desktop.locator("#menu").scrollIntoViewIfNeeded();
console.log("menu", await desktop.locator("#menu").isVisible());
const stuck = desk.sectionHeight > desk.viewport * 1.6;
console.log("tall section", stuck, desk.sectionHeight);

const phone = await browser.newPage({ locale: "he-IL" });
const mobile = await check(phone, "mobile", 390, 844);
const overflow = await phone.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
console.log("mobile overflow", overflow);
const ratioOk = Math.abs(mobile.ratio - mobile.expected) < 0.02;
console.log("mobile ratio intact", ratioOk);
const inside = [desk, mobile].every(
  (shot) => shot.top >= -2 && shot.left >= -2 && shot.left < 80,
);
console.log("fully inside viewport", inside);
console.log("errors", errors);
await browser.close();
if (
  desk.assembly ||
  mobile.assembly ||
  stuck ||
  !desk.complete ||
  !ratioOk ||
  desk.fit !== "contain" ||
  !inside ||
  mobile.orderBottom <= 0 ||
  mobile.orderBottom > mobile.viewport + 1 ||
  desk.orderBottom <= 0 ||
  desk.orderBottom > desk.viewport + 1 ||
  !String(desk.smokeMotion).includes("hero-smoke")
) {
  process.exitCode = 1;
}
