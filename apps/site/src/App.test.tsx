import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { App } from "./App.js";
import { SITE_COPY, SITE_LOCALES } from "./lib/i18n.js";

describe("Site App", () => {
  it("renders all sections cleanly in DE, EN, and ES via SSR", () => {
    for (const locale of SITE_LOCALES) {
      const rawHtml = renderToStaticMarkup(
        createElement(App, {
          initialLocale: locale,
          appUrlOverride: "https://app.example.com",
        }),
      );
      const html = rawHtml.replaceAll("&amp;", "&");
      const copy = SITE_COPY[locale];

      expect(html).toContain(copy.hero.headline);
      expect(html).toContain(copy.preview.title);
      expect(html).toContain(copy.layers.title);
      expect(html).toContain(copy.laws.title);
      expect(html).toContain(copy.features.title);
      expect(html).toContain(copy.access.title);
      expect(html).toContain(copy.faq.title);
      expect(rawHtml).toContain('href="https://app.example.com/login"');
      expect(rawHtml).toContain('href="https://app.example.com/register"');
      expect(rawHtml).toContain('data-preview-tab="today"');
      expect(rawHtml).toContain('data-preview-tab="review"');
      expect(rawHtml).toContain('data-preview-tab="coherence"');
      expect(rawHtml).toContain('data-invite-input="true"');
    }
  });

  it("falls back safely to #access when no app URL is configured", () => {
    const html = renderToStaticMarkup(
      createElement(App, {
        initialLocale: "de",
        appUrlOverride: null,
      }),
    );

    expect(html).toContain('href="#access"');
    expect(html).toContain(SITE_COPY.de.access.member.noUrlHint);
  });
});
