import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

function installedVersion(name: string): string | null {
  const file = path.join(process.cwd(), "node_modules", name, "package.json");
  if (!existsSync(file)) return null;
  const parsed = JSON.parse(readFileSync(file, "utf8")) as { version?: string };
  return parsed.version ?? null;
}

/** Compares the numeric core of a version. Pre-release suffixes are ignored. */
function atLeast(version: string, major: number, minor: number, patch: number): boolean {
  const [core] = version.split("-");
  const [a = 0, b = 0, c = 0] = core.split(".").map((part) => Number(part));
  if (a !== major) return a > major;
  if (b !== minor) return b > minor;
  return c >= patch;
}

describe("patched dependencies", () => {
  it("installs the deepmerge-ts release that fixes GHSA-ggr8-5vv4-36mx", () => {
    const version = installedVersion("deepmerge-ts");
    expect(version, "deepmerge-ts is missing; the Prisma override did not apply").toBeTruthy();
    expect(atLeast(version!, 8, 0, 0)).toBe(true);
  });

  it("installs Vitest 4.1.12 or newer so @vitest/mocker is outside the advisory range", () => {
    const vitest = installedVersion("vitest");
    const mocker = installedVersion("@vitest/mocker");
    expect(vitest).toBeTruthy();
    expect(mocker).toBeTruthy();
    expect(atLeast(vitest!, 4, 1, 12)).toBe(true);
    expect(atLeast(mocker!, 4, 1, 12)).toBe(true);
  });

  it("does not keep a vulnerable tinypool", () => {
    const version = installedVersion("tinypool");
    if (version === null) return;
    expect(atLeast(version, 2, 1, 2)).toBe(true);
  });
});
