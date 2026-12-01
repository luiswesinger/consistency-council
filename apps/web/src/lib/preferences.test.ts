import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ADVANCED_MODE_STORAGE_KEY,
  HELP_HINTS_STORAGE_KEY,
  openSystemGuide,
  readAdvancedMode,
  readHelpHints,
  SYSTEM_GUIDE_OPEN_EVENT,
  writeAdvancedMode,
  writeHelpHints,
} from "./preferences.js";

describe("preferences (advancedMode & helpHints)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to false when window is unavailable (SSR)", () => {
    expect(readAdvancedMode()).toBe(false);
    expect(readHelpHints()).toBe(true);
  });

  it("reads and writes advanced mode cleanly using localStorage", () => {
    const store = new Map<string, string>();
    const dispatchedEvents: string[] = [];
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
      dispatchEvent: (ev: Event) => {
        dispatchedEvents.push(ev.type);
        return true;
      },
    });

    expect(readAdvancedMode()).toBe(false);

    writeAdvancedMode(true);
    expect(store.get(ADVANCED_MODE_STORAGE_KEY)).toBe("1");
    expect(readAdvancedMode()).toBe(true);

    writeAdvancedMode(false);
    expect(store.has(ADVANCED_MODE_STORAGE_KEY)).toBe(false);
    expect(readAdvancedMode()).toBe(false);
    expect(dispatchedEvents).toHaveLength(2);
  });

  it("defaults helpHints to true, persists '0' when disabled, and emits system guide events", () => {
    const store = new Map<string, string>();
    const dispatchedEvents: string[] = [];
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => {
          store.set(key, val);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
      dispatchEvent: (ev: Event) => {
        dispatchedEvents.push(ev.type);
        return true;
      },
    });

    expect(readHelpHints()).toBe(true);

    writeHelpHints(false);
    expect(store.get(HELP_HINTS_STORAGE_KEY)).toBe("0");
    expect(readHelpHints()).toBe(false);

    writeHelpHints(true);
    expect(store.has(HELP_HINTS_STORAGE_KEY)).toBe(false);
    expect(readHelpHints()).toBe(true);

    openSystemGuide();
    expect(dispatchedEvents).toContain(SYSTEM_GUIDE_OPEN_EVENT);
  });
});
