import { describe, expect, it } from "vitest";
import { SITE_COPY, SITE_LOCALES } from "./i18n.js";

function collectKeyPaths(obj: unknown, prefix = ""): string[] {
  if (typeof obj === "string") {
    return [prefix];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((val, idx) => collectKeyPaths(val, `${prefix}[${idx}]`));
  }
  if (obj && typeof obj === "object") {
    return Object.entries(obj).flatMap(([key, val]) =>
      collectKeyPaths(val, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

function collectLeafStrings(obj: unknown): string[] {
  if (typeof obj === "string") {
    return [obj];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((val) => collectLeafStrings(val));
  }
  if (obj && typeof obj === "object") {
    return Object.values(obj).flatMap((val) => collectLeafStrings(val));
  }
  return [];
}

describe("site i18n completeness", () => {
  it("exposes identical key structure across DE, EN, and ES", () => {
    const baseKeys = collectKeyPaths(SITE_COPY.de).sort();
    for (const locale of SITE_LOCALES) {
      expect(collectKeyPaths(SITE_COPY[locale]).sort()).toEqual(baseKeys);
    }
  });

  it("contains zero empty translated strings in any locale", () => {
    for (const locale of SITE_LOCALES) {
      const leaves = collectLeafStrings(SITE_COPY[locale]);
      expect(leaves.length).toBeGreaterThan(80);
      for (const value of leaves) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
