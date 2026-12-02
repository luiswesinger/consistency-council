import type { Locale } from "@coherence/contracts";
import { useEffect, useState } from "react";
import { AccessSection } from "./components/AccessSection.js";
import { FaqSection } from "./components/FaqSection.js";
import { FeaturesTrustSection } from "./components/FeaturesTrustSection.js";
import { HeroSection } from "./components/HeroSection.js";
import { InteractivePreview } from "./components/InteractivePreview.js";
import { SiteFooter } from "./components/SiteFooter.js";
import { SiteHeader } from "./components/SiteHeader.js";
import { SystemLawsSection } from "./components/SystemLawsSection.js";
import { VerticalLayersSection } from "./components/VerticalLayersSection.js";
import {
  getSiteCopy,
  readStoredLocale,
  writeStoredLocale,
} from "./lib/i18n.js";
import {
  buildLoginUrl,
  buildRegisterUrl,
  getConfiguredAppUrl,
  normalizeAppUrl,
} from "./lib/site-config.js";
import { useTheme } from "./lib/theme.js";

export interface AppProps {
  initialLocale?: Locale | undefined;
  appUrlOverride?: string | null | undefined;
}

export function App({ initialLocale, appUrlOverride }: AppProps) {
  const [locale, setLocale] = useState<Locale>(
    () => initialLocale ?? readStoredLocale(),
  );
  const { preference: themePreference, setTheme } = useTheme();
  const copy = getSiteCopy(locale);

  const appUrl =
    appUrlOverride !== undefined
      ? normalizeAppUrl(appUrlOverride)
      : getConfiguredAppUrl();
  const loginUrl = buildLoginUrl(appUrl);
  const registerUrl = buildRegisterUrl(appUrl);

  function handleLocaleChange(next: Locale) {
    setLocale(next);
    writeStoredLocale(next);
  }

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    document.documentElement.lang = locale;
    document.title = copy.meta.title;
  }, [locale, copy.meta.title]);

  return (
    <div className="min-h-dvh w-full bg-bg text-text">
      <SiteHeader
        copy={copy}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        themePreference={themePreference}
        onThemeChange={setTheme}
        loginUrl={loginUrl}
      />

      <main>
        <HeroSection
          copy={copy}
          loginUrl={loginUrl}
          registerUrl={registerUrl}
        />
        <InteractivePreview copy={copy} />
        <VerticalLayersSection copy={copy} />
        <SystemLawsSection copy={copy} />
        <FeaturesTrustSection copy={copy} />
        <AccessSection
          copy={copy}
          appUrl={appUrl}
          loginUrl={loginUrl}
          registerUrl={registerUrl}
        />
        <FaqSection copy={copy} />
      </main>

      <SiteFooter copy={copy} loginUrl={loginUrl} />
    </div>
  );
}
