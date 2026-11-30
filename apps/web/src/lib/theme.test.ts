import { describe, expect, it } from "vitest";
import {
  isThemePreference,
  nextThemePreference,
  readThemePreference,
  resolveTheme,
  THEME_COLORS,
  THEME_OPTIONS,
} from "./theme.js";

describe("theme utilities", () => {
  it("exposes dark as default preference in SSR and non-browser environments", () => {
    expect(THEME_OPTIONS).toEqual(["dark", "light", "system"]);
    expect(readThemePreference()).toBe("dark");
  });

  it("validates ThemePreference strings strictly", () => {
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("auto")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
    expect(isThemePreference(undefined)).toBe(false);
  });

  it("resolves explicit and system themes deterministically", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(THEME_COLORS.dark).toBe("#090c10");
    expect(THEME_COLORS.light).toBe("#f3f6fb");
  });

  it("cycles dark -> light -> system -> dark", () => {
    expect(nextThemePreference("dark")).toBe("light");
    expect(nextThemePreference("light")).toBe("system");
    expect(nextThemePreference("system")).toBe("dark");
  });
});
