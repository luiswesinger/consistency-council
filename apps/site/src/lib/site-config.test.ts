import { describe, expect, it } from "vitest";
import {
  assetUrl,
  buildLoginUrl,
  buildRegisterUrl,
  normalizeAppUrl,
  resolveInviteInput,
} from "./site-config.js";

describe("site-config", () => {
  it("normalizes valid http and https app URLs without trailing slashes or query strings", () => {
    expect(normalizeAppUrl("https://coherence.example.com/")).toBe(
      "https://coherence.example.com",
    );
    expect(normalizeAppUrl("  http://127.0.0.1:3000/app///?x=1#top  ")).toBe(
      "http://127.0.0.1:3000/app",
    );
  });

  it("rejects empty, malformed, credential-bearing, or unsafe URLs", () => {
    expect(normalizeAppUrl("")).toBeNull();
    expect(normalizeAppUrl("   ")).toBeNull();
    expect(normalizeAppUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeAppUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(
      normalizeAppUrl("https://user:pass@coherence.example.com"),
    ).toBeNull();
    expect(normalizeAppUrl("not a url")).toBeNull();
  });

  it("builds /login and /register links safely", () => {
    expect(buildLoginUrl("https://app.example.com/")).toBe(
      "https://app.example.com/login",
    );
    expect(buildLoginUrl(null)).toBeNull();

    expect(buildRegisterUrl("https://app.example.com", " tok_123 ")).toBe(
      "https://app.example.com/register?code=tok_123",
    );
    expect(buildRegisterUrl("https://app.example.com")).toBe(
      "https://app.example.com/register",
    );
    expect(buildRegisterUrl(null, "tok_123")).toBeNull();
  });

  it("resolves pasted invite URLs and raw invite codes", () => {
    expect(resolveInviteInput("", "https://app.example.com")).toEqual({
      kind: "empty",
    });

    expect(
      resolveInviteInput(
        "https://council.example.org/register?code=secretToken42",
        null,
      ),
    ).toEqual({
      kind: "url",
      href: "https://council.example.org/register?code=secretToken42",
      code: "secretToken42",
    });

    expect(
      resolveInviteInput("invite-abc-99", "https://app.example.com"),
    ).toEqual({
      kind: "url",
      href: "https://app.example.com/register?code=invite-abc-99",
      code: "invite-abc-99",
    });

    expect(resolveInviteInput("invite-abc-99", null)).toEqual({
      kind: "needs_app_url",
      code: "invite-abc-99",
    });

    expect(
      resolveInviteInput("javascript:alert(1)", "https://app.example.com"),
    ).toEqual({
      kind: "invalid",
    });
    expect(
      resolveInviteInput("data:text/plain,abc", "https://app.example.com"),
    ).toEqual({
      kind: "invalid",
    });
    expect(
      resolveInviteInput("https://not valid url", "https://app.example.com"),
    ).toEqual({
      kind: "invalid",
    });
    expect(resolveInviteInput("a b", "https://app.example.com")).toEqual({
      kind: "invalid",
    });
  });

  it("resolves asset paths cleanly without double slashes", () => {
    const resolved = assetUrl("./logo.svg");
    expect(resolved.endsWith("/logo.svg")).toBe(true);
    expect(resolved.includes("//logo.svg")).toBe(false);
  });
});
