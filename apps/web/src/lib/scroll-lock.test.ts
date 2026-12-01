import { afterEach, describe, expect, it, vi } from "vitest";
import { acquireBodyScrollLock } from "./scroll-lock.js";

describe("scroll-lock", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is an SSR-safe no-op when document is unavailable", () => {
    const release = acquireBodyScrollLock();
    expect(() => release()).not.toThrow();
  });

  it("locks and restores html/body overflow, overscrollBehavior, and visualViewport vars with ref-counted stacking", () => {
    const props = new Map<string, string>();
    const htmlDataset: Record<string, string | undefined> = {};
    const htmlStyle = {
      overflow: "visible",
      overscrollBehavior: "auto",
      setProperty: (k: string, v: string) => {
        props.set(k, v);
      },
      removeProperty: (k: string) => {
        props.delete(k);
      },
    };
    const bodyStyle: Record<string, string> = {
      overflow: "",
      overscrollBehavior: "",
    };

    const vvListeners = new Map<string, () => void>();
    const visualViewport = {
      offsetTop: 44,
      height: 620,
      addEventListener: (ev: string, cb: () => void) => {
        vvListeners.set(ev, cb);
      },
      removeEventListener: (ev: string, cb: () => void) => {
        if (vvListeners.get(ev) === cb) {
          vvListeners.delete(ev);
        }
      },
    };

    vi.stubGlobal("document", {
      documentElement: { style: htmlStyle, dataset: htmlDataset },
      body: { style: bodyStyle },
    });
    vi.stubGlobal("window", {
      innerHeight: 844,
      visualViewport,
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    const releaseFirst = acquireBodyScrollLock();
    expect(htmlStyle.overflow).toBe("hidden");
    expect(htmlStyle.overscrollBehavior).toBe("none");
    expect(bodyStyle.overflow).toBe("hidden");
    expect(bodyStyle.overscrollBehavior).toBe("none");
    expect(props.get("--modal-vp-top")).toBe("44px");
    expect(props.get("--modal-vp-height")).toBe("620px");
    // 620 < 844 * 0.78 (658.32) -> keyboard detected
    expect(htmlDataset.modalKeyboard).toBe("1");

    // Keyboard closes -> height returns to 740, keyboard flag clears
    visualViewport.offsetTop = 0;
    visualViewport.height = 740;
    vvListeners.get("resize")?.();
    expect(props.get("--modal-vp-top")).toBe("0px");
    expect(props.get("--modal-vp-height")).toBe("740px");
    expect(htmlDataset.modalKeyboard).toBeUndefined();

    // Second stacked modal acquires without overwriting the original saved styles
    const releaseSecond = acquireBodyScrollLock();
    expect(htmlStyle.overflow).toBe("hidden");
    expect(bodyStyle.overflow).toBe("hidden");

    // Releasing only one modal keeps background locked & viewport listeners active
    releaseFirst();
    // Double-release is idempotent
    releaseFirst();
    expect(htmlStyle.overflow).toBe("hidden");
    expect(bodyStyle.overflow).toBe("hidden");
    expect(props.get("--modal-vp-height")).toBe("740px");

    // Releasing final modal restores initial styles and cleans up viewport listeners/vars
    releaseSecond();
    expect(htmlStyle.overflow).toBe("visible");
    expect(htmlStyle.overscrollBehavior).toBe("auto");
    expect(bodyStyle.overflow).toBe("");
    expect(bodyStyle.overscrollBehavior).toBe("");
    expect(props.has("--modal-vp-top")).toBe(false);
    expect(props.has("--modal-vp-height")).toBe(false);
    expect(htmlDataset.modalKeyboard).toBeUndefined();
    expect(vvListeners.size).toBe(0);
  });
});
