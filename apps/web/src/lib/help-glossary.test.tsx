import { type Locale, LocaleSchema } from "@coherence/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConceptInfoButton } from "../components/ui/ConceptInfoButton.js";
import { SystemGuideModal } from "../components/ui/SystemGuideModal.js";
import {
  getHelpGlossary,
  HELP_GLOSSARY,
  HELP_TOPIC_IDS,
  type HelpGlossaryCopy,
} from "./help-glossary.js";
import { HELP_HINTS_STORAGE_KEY } from "./preferences.js";

function makeTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Number.POSITIVE_INFINITY,
      },
    },
  });
}

function collectLeafStrings(obj: unknown): string[] {
  if (typeof obj === "string") {
    return [obj];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((v) => collectLeafStrings(v));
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
      if (typeof val === "string") return [next];
      if (Array.isArray(val)) return [`${next}#${val.length}`];
      return collectKeys(val, next);
    });
  }
  return [];
}

describe("help-glossary, ConceptInfoButton & SystemGuideModal", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maintains full non-empty glossary parity across de, en, and es for all topics and guide layers", () => {
    const deKeys = collectKeys(HELP_GLOSSARY.de).sort();
    expect(deKeys.length).toBeGreaterThan(0);

    for (const locale of LocaleSchema.options satisfies readonly Locale[]) {
      const copy: HelpGlossaryCopy = HELP_GLOSSARY[locale];
      expect(getHelpGlossary(locale)).toEqual(copy);
      expect(collectKeys(copy).sort()).toEqual(deKeys);
      expect(Object.keys(copy.topics).sort()).toEqual(
        [...HELP_TOPIC_IDS].sort(),
      );
      expect(copy.guide.layers).toHaveLength(5);
      expect(copy.guide.principles).toHaveLength(3);
      const strings = collectLeafStrings(copy);
      expect(strings.every((s) => s.trim().length > 0)).toBe(true);
    }
  });

  it("renders ConceptInfoButton popover when open and hides completely when helpHints preference is disabled", () => {
    const queryClient = makeTestQueryClient();
    const copyDe = getHelpGlossary("de");

    const openHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(ConceptInfoButton, {
          topic: "mve",
          locale: "de",
          initialOpen: true,
        }),
      ),
    );
    expect(openHtml).toContain('data-concept-info="mve"');
    expect(openHtml).toContain('data-concept-popover="mve"');
    expect(openHtml).toContain('data-open-system-guide="true"');
    expect(openHtml).toContain(copyDe.topics.mve.title);
    expect(openHtml).toContain(copyDe.topics.mve.example);

    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => (key === HELP_HINTS_STORAGE_KEY ? "0" : null),
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    const disabledHtml = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(ConceptInfoButton, {
          topic: "mve",
          locale: "de",
        }),
      ),
    );
    expect(disabledHtml).toBe("");
  });

  it("renders SystemGuideModal with 5 layers, 3 principles, mode comparison, and conditional Superuser enable button", () => {
    const standardHtml = renderToStaticMarkup(
      createElement(SystemGuideModal, {
        open: true,
        locale: "de",
        advancedMode: false,
        onClose: () => {},
        onEnableAdvancedMode: () => {},
      }),
    );
    const guideDe = getHelpGlossary("de").guide;
    expect(standardHtml).toContain('data-system-guide-modal="true"');
    expect(standardHtml).toContain('data-guide-layers="true"');
    expect(standardHtml).toContain('data-guide-principles="true"');
    expect(standardHtml).toContain('data-guide-modes="true"');
    expect(standardHtml).toContain('data-close-system-guide="true"');
    expect(standardHtml).toContain('data-guide-enable-superuser="true"');
    expect(standardHtml).toContain(guideDe.title);

    const superuserHtml = renderToStaticMarkup(
      createElement(SystemGuideModal, {
        open: true,
        locale: "en",
        advancedMode: true,
        onClose: () => {},
        onEnableAdvancedMode: () => {},
      }),
    );
    expect(superuserHtml).toContain('data-system-guide-modal="true"');
    expect(superuserHtml).not.toContain('data-guide-enable-superuser="true"');

    expect(
      renderToStaticMarkup(
        createElement(SystemGuideModal, {
          open: false,
          locale: "en",
          advancedMode: false,
          onClose: () => {},
        }),
      ),
    ).toBe("");
  });
});
