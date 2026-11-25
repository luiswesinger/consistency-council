import {
  type AuthUser,
  type Locale,
  LocaleSchema,
  type UpdatePreferencesBody,
  UpdatePreferencesRequestSchema,
} from "@coherence/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { ApiClientError } from "../../lib/api-client.js";

export const FALLBACK_IANA_TIMEZONES: readonly string[] = [
  "Europe/Berlin",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Vienna",
  "Europe/Zurich",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/Bogota",
  "America/Argentina/Buenos_Aires",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
  "UTC",
];

export function isValidIanaTimezone(tz: string): boolean {
  const trimmed = tz.trim();
  if (trimmed.length < 2 || trimmed.length > 64) {
    return false;
  }
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function getBrowserTimezone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof resolved === "string" && isValidIanaTimezone(resolved)) {
      return resolved.trim();
    }
  } catch {
    // Fallback below when Intl timezone resolution is unavailable.
  }
  return "Europe/Berlin";
}

export function getSupportedTimezones(
  extraZones: readonly string[] = [],
): string[] {
  let baseZones: readonly string[] = FALLBACK_IANA_TIMEZONES;
  try {
    if (
      typeof Intl !== "undefined" &&
      typeof Intl.supportedValuesOf === "function"
    ) {
      const supported = Intl.supportedValuesOf("timeZone");
      if (supported.length > 0) {
        baseZones = supported;
      }
    }
  } catch {
    baseZones = FALLBACK_IANA_TIMEZONES;
  }

  const zoneSet = new Set<string>();
  for (const tz of baseZones) {
    const trimmed = tz.trim();
    if (trimmed.length > 0) {
      zoneSet.add(trimmed);
    }
  }
  for (const extra of extraZones) {
    const trimmed = extra.trim();
    if (trimmed.length > 0 && isValidIanaTimezone(trimmed)) {
      zoneSet.add(trimmed);
    }
  }

  return Array.from(zoneSet).sort((a, b) => a.localeCompare(b));
}

export interface PreferencesFormInput {
  displayName: string;
  timezone: string;
  locale: string;
}

export type PreferencesValidationErrorCode =
  | "displayNameLength"
  | "timezoneInvalid"
  | "localeInvalid"
  | "schemaInvalid";

export type PreferencesValidationResult =
  | {
      ok: true;
      payload: UpdatePreferencesBody;
      normalized: {
        displayName: string;
        timezone: string;
        locale: Locale;
      };
      hasChanges: boolean;
    }
  | {
      ok: false;
      errorCode: PreferencesValidationErrorCode;
    };

export function normalizeAndValidatePreferences(
  input: PreferencesFormInput,
  currentUser?: AuthUser | null,
): PreferencesValidationResult {
  const displayName = input.displayName.trim();
  if (displayName.length < 2 || displayName.length > 60) {
    return { ok: false, errorCode: "displayNameLength" };
  }

  const timezone = input.timezone.trim();
  if (!isValidIanaTimezone(timezone)) {
    return { ok: false, errorCode: "timezoneInvalid" };
  }

  const parsedLocale = LocaleSchema.safeParse(input.locale);
  if (!parsedLocale.success) {
    return { ok: false, errorCode: "localeInvalid" };
  }

  const payload: UpdatePreferencesBody = {};
  if (!currentUser || displayName !== currentUser.displayName) {
    payload.displayName = displayName;
  }
  if (!currentUser || timezone !== currentUser.timezone) {
    payload.timezone = timezone;
  }
  if (!currentUser || parsedLocale.data !== currentUser.locale) {
    payload.locale = parsedLocale.data;
  }

  const hasChanges = Object.keys(payload).length > 0;
  if (hasChanges && payload.timezone === undefined) {
    // Include timezone whenever submitting a patch because TimezoneSchema defaults omitted values to "Europe/Berlin".
    payload.timezone = timezone;
  }

  const schemaCheck = UpdatePreferencesRequestSchema.safeParse(
    hasChanges ? payload : { displayName, timezone, locale: parsedLocale.data },
  );
  if (!schemaCheck.success) {
    return { ok: false, errorCode: "schemaInvalid" };
  }

  return {
    ok: true,
    payload: hasChanges ? schemaCheck.data : {},
    normalized: {
      displayName,
      timezone,
      locale: parsedLocale.data,
    },
    hasChanges,
  };
}

const ApiIssueSchema = z.object({
  message: z.string(),
  path: z.array(z.union([z.string(), z.number()])).optional(),
});

const ApiIssuesListSchema = z.array(ApiIssueSchema);

export function formatPreferencesApiError(
  err: unknown,
  fallback: string,
): string {
  if (!(err instanceof ApiClientError)) {
    if (err instanceof Error && err.message.trim().length > 0) {
      return err.message;
    }
    return fallback;
  }

  const baseMessage = err.message.trim().length > 0 ? err.message : fallback;
  const parsedDetails = ApiIssuesListSchema.safeParse(err.details);
  if (parsedDetails.success && parsedDetails.data.length > 0) {
    const lines = parsedDetails.data.slice(0, 3).map((issue) => {
      const pathStr =
        issue.path && issue.path.length > 0 ? issue.path.join(".") : "";
      return pathStr ? `${pathStr}: ${issue.message}` : issue.message;
    });
    if (lines.length > 0) {
      return `${baseMessage} (${lines.join("; ")})`;
    }
  }

  return baseMessage;
}

export function invalidateNonAuthQueries(
  queryClient: QueryClient,
): Promise<void> {
  return queryClient.invalidateQueries({
    predicate: (query) => query.queryKey[0] !== "auth",
  });
}
