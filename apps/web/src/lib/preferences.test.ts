import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ADVANCED_MODE_STORAGE_KEY,
  readAdvancedMode,
  writeAdvancedMode,
} from "./preferences.js";

describe("preferences (advancedMode)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to false when window is unavailable (SSR)", () => {
    expect(readAdvancedMode()).toBe(false);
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
});
