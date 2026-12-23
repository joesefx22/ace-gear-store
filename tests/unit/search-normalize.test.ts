import { describe, expect, it } from "vitest";

import {
  escapeLikePattern,
  isShortSearchQuery,
  normalizeSearchText,
  prepareSearchQuery,
  toArabicAltForm,
} from "@/lib/core/search-normalize";

describe("bilingual Arabic/English search normalization", () => {
  it("normalizes alef variants, alif maqsura, tashkeel, and tatweel while PRESERVING ta marbuta", () => {
    expect(normalizeSearchText("أديداس")).toBe("اديداس");
    expect(normalizeSearchText("إيطاليا")).toBe("ايطاليا");
    expect(normalizeSearchText("هَدَى")).toBe("هدي");
    expect(normalizeSearchText("بابـلات")).toBe("بابلات");
    expect(normalizeSearchText("شنطة مضرب")).toBe("شنطة مضرب");
    expect(toArabicAltForm("شنطة مضرب")).toBe("شنطه مضرب");
  });

  it("produces ta marbuta alternate form separately without overwriting base form", () => {
    const prepared = prepareSearchQuery("شنطة بادل");
    expect(prepared.base).toBe("شنطة بادل");
    expect(prepared.alt).toBe("شنطه بادل");
    expect(prepared.hasAltVariant).toBe(true);
  });

  it("routes 2-char queries through the short-query prefix path", () => {
    expect(isShortSearchQuery("hd")).toBe(true);
    expect(isShortSearchQuery("بادل")).toBe(false);
    expect(prepareSearchQuery("98").isShort).toBe(true);
    expect(prepareSearchQuery("98").likePrefixBase).toBe("98%");
  });

  it("escapes LIKE wildcards safely", () => {
    expect(escapeLikePattern("100%_off\\test")).toBe("100\\%\\_off\\\\test");
  });
});
