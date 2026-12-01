import { describe, expect, it } from "vitest";
import { parseClampedInt } from "./number-input.js";

describe("number-input (parseClampedInt)", () => {
  it("parses valid integers including zero and user edits after clearing default", () => {
    expect(parseClampedInt("5", 1, 1, 100)).toBe(5);
    expect(parseClampedInt(" 42 ", 1, 1, 100)).toBe(42);
    expect(parseClampedInt("0", 2, 0, 100)).toBe(0);
  });

  it("falls back cleanly for empty drafts or invalid text without snapping early", () => {
    expect(parseClampedInt("", 1, 1, 100)).toBe(1);
    expect(parseClampedInt("   ", 30, 1, 365)).toBe(30);
    expect(parseClampedInt("abc", 2, 0, 100)).toBe(2);
  });

  it("clamps out-of-range integers to [min, max]", () => {
    expect(parseClampedInt("0", 1, 1, 100)).toBe(1);
    expect(parseClampedInt("-5", 2, 0, 100)).toBe(0);
    expect(parseClampedInt("999", 1, 1, 100)).toBe(100);
  });
});
