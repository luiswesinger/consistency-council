export type InviteResolution =
  | { kind: "empty" }
  | { kind: "url"; href: string; code?: string | undefined }
  | { kind: "needs_app_url"; code: string }
  | { kind: "invalid" };

const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** Normalize a configured app URL, allowing only http/https origins + optional path without trailing slash. */
export function normalizeAppUrl(raw?: string | null): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${cleanPath}`;
}

/** Resolve VITE_APP_URL injected at build time. */
export function getConfiguredAppUrl(): string | null {
  const raw = import.meta.env?.VITE_APP_URL;
  return typeof raw === "string" ? normalizeAppUrl(raw) : null;
}

/** Build the target /login link for the configured app instance. */
export function buildLoginUrl(appUrl: string | null): string | null {
  const base = normalizeAppUrl(appUrl);
  return base ? `${base}/login` : null;
}

/** Build the target /register link, optionally prefilling an invite code query parameter. */
export function buildRegisterUrl(
  appUrl: string | null,
  inviteCode?: string,
): string | null {
  const base = normalizeAppUrl(appUrl);
  if (!base) {
    return null;
  }
  const trimmedCode = inviteCode?.trim();
  if (!trimmedCode) {
    return `${base}/register`;
  }
  return `${base}/register?code=${encodeURIComponent(trimmedCode)}`;
}

/**
 * Parse either a pasted full invite URL (http(s)://.../register?code=...)
 * or a raw invite code and produce a safe navigation outcome.
 */
export function resolveInviteInput(
  rawInput: string,
  appUrl: string | null,
): InviteResolution {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: "empty" };
  }

  if (
    SCHEME_PREFIX_RE.test(trimmed) ||
    trimmed.startsWith("//") ||
    trimmed.includes("://")
  ) {
    if (/\s/.test(trimmed)) {
      return { kind: "invalid" };
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { kind: "invalid" };
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { kind: "invalid" };
    }
    if (parsed.username || parsed.password) {
      return { kind: "invalid" };
    }

    const code = parsed.searchParams.get("code")?.trim() || undefined;
    const looksLikeInviteRoute =
      parsed.pathname.replace(/\/+$/, "").endsWith("/register") ||
      code !== undefined;
    if (!looksLikeInviteRoute) {
      return { kind: "invalid" };
    }

    return {
      kind: "url",
      href: parsed.toString(),
      ...(code ? { code } : {}),
    };
  }

  if (
    /\s/.test(trimmed) ||
    /[<>'"`\\/?#]/.test(trimmed) ||
    trimmed.length < 3
  ) {
    return { kind: "invalid" };
  }

  const href = buildRegisterUrl(appUrl, trimmed);
  if (!href) {
    return { kind: "needs_app_url", code: trimmed };
  }

  return {
    kind: "url",
    href,
    code: trimmed,
  };
}

/** Prefix a public static asset path with Vite's BASE_URL safely (handles "./" and "/subpath/"). */
export function assetUrl(relativePath: string): string {
  const rawBase =
    typeof import.meta.env?.BASE_URL === "string"
      ? import.meta.env.BASE_URL
      : "./";
  const baseWithSlash = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  const cleanRelative = relativePath.replace(/^\.?\//, "");
  return `${baseWithSlash}${cleanRelative}`;
}
