import { describe, expect, it } from "vitest";

import { splitBreadVariants } from "@/lib/bread-variants";

describe("splitBreadVariants", () => {
  it("splits a combined bread variant at the same price", () => {
    expect(
      splitBreadVariants([
        { id: "pita", label: "פיתה", price: 46 },
        { id: "bread", label: "באגט, פרנה או ג'בטה", price: 54 },
      ]),
    ).toEqual([
      { id: "pita", label: "פיתה", price: 46 },
      { id: "baguette", label: "בגט", price: 54 },
      { id: "frena", label: "פרנה", price: 54 },
      { id: "gabata", label: "גבטה", price: 54 },
    ]);
  });

  it("normalises spelling and leaves other variants alone", () => {
    expect(
      splitBreadVariants([
        { id: "baguette", label: "באגט", price: 54 },
        { id: "meal", label: "מנה", price: 54 },
      ]),
    ).toEqual([
      { id: "baguette", label: "בגט", price: 54 },
      { id: "meal", label: "מנה", price: 54 },
    ]);
  });
});
