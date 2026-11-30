import { type Locale, LocaleSchema } from "@coherence/contracts";
import { describe, expect, it } from "vitest";
import { BASE_I18N, type BaseCopy, getBaseCopy, LOCALE_TAGS } from "./i18n.js";

function collectLeafStrings(obj: unknown): string[] {
  if (typeof obj === "string") {
    return [obj];
  }
  if (obj && typeof obj === "object") {
    return Object.values(obj).flatMap((v) => collectLeafStrings(v));
  }
  return [];
}

function collectKeys(obj: unknown, prefix = ""): string[] {
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    return Object.entries(obj).flatMap(([key, val]) => {
      const next = prefix ? `${prefix}.${key}` : key;
      return typeof val === "string" ? [next] : collectKeys(val, next);
    });
  }
  return [];
}

describe("BASE_I18N & LOCALE_TAGS", () => {
  it("covers all LocaleSchema options in LOCALE_TAGS", () => {
    for (const locale of LocaleSchema.options) {
      expect(LOCALE_TAGS[locale]).toBeTruthy();
    }
    expect(Object.keys(LOCALE_TAGS).sort()).toEqual(
      [...LocaleSchema.options].sort(),
    );
  });

  it("ensures complete non-empty key parity across de, en, and es", () => {
    const deKeys = collectKeys(BASE_I18N.de).sort();
    expect(deKeys.length).toBeGreaterThan(0);

    for (const locale of LocaleSchema.options) {
      const dict: BaseCopy = BASE_I18N[locale];
      expect(collectKeys(dict).sort()).toEqual(deKeys);
      const leafStrings = collectLeafStrings(dict);
      expect(leafStrings.length).toBe(deKeys.length);
      expect(leafStrings.every((s) => s.trim().length > 0)).toBe(true);
    }
  });

  it("getBaseCopy defaults to en and resolves each locale", () => {
    expect(getBaseCopy()).toEqual(BASE_I18N.en);
    for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
      expect(getBaseCopy(locale)).toEqual(BASE_I18N[locale]);
      expect(getBaseCopy(locale).nav.analytics.trim().length).toBeGreaterThan(
        0,
      );
      expect(getBaseCopy(locale).theme.dark.trim().length).toBeGreaterThan(0);
      expect(
        getBaseCopy(locale).mobile.backToLogging.trim().length,
      ).toBeGreaterThan(0);
    }
  });
});
