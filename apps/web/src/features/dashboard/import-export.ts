import {
  ExportBundleSchema,
  type IsoDate,
  LegacyPrototypeExportSchema,
  type PrototypeImportPayload,
  PrototypeImportPayloadSchema,
  parseSpecYaml,
} from "@coherence/contracts";

export type ImportParseErrorKey =
  | "emptyFile"
  | "unsupportedExtension"
  | "invalidJson"
  | "invalidBundle"
  | "invalidYaml";

export type ImportParseResult =
  | {
      ok: true;
      format: "v2" | "legacy" | "yaml";
      payload: PrototypeImportPayload;
      summary: {
        cycleId: string;
        dailyLogsCount: number;
        reviewsCount: number;
      };
    }
  | {
      ok: false;
      errorKey: ImportParseErrorKey;
      details?: string;
    };

export function parseImportFileContent(
  filename: string,
  rawText: string,
): ImportParseResult {
  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return { ok: false, errorKey: "emptyFile" };
  }

  const lower = filename.toLowerCase();
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) {
    try {
      const spec = parseSpecYaml(rawText);
      const payloadCheck = PrototypeImportPayloadSchema.safeParse({
        mode: "spec_yaml_only",
        yamlContent: rawText,
      });
      if (!payloadCheck.success) {
        return {
          ok: false,
          errorKey: "invalidYaml",
          details: payloadCheck.error.issues[0]?.message ?? "Invalid YAML",
        };
      }
      return {
        ok: true,
        format: "yaml",
        payload: payloadCheck.data,
        summary: {
          cycleId: spec.system_state.cycle_id,
          dailyLogsCount: 0,
          reviewsCount: 0,
        },
      };
    } catch (err) {
      return {
        ok: false,
        errorKey: "invalidYaml",
        details: err instanceof Error ? err.message : "YAML parse failure",
      };
    }
  }

  if (!lower.endsWith(".json")) {
    return { ok: false, errorKey: "unsupportedExtension" };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return { ok: false, errorKey: "invalidJson" };
  }

  const wrapped = PrototypeImportPayloadSchema.safeParse(parsedJson);
  if (wrapped.success) {
    if (wrapped.data.mode === "spec_yaml_only") {
      try {
        const spec = parseSpecYaml(wrapped.data.yamlContent);
        return {
          ok: true,
          format: "yaml",
          payload: wrapped.data,
          summary: {
            cycleId: spec.system_state.cycle_id,
            dailyLogsCount: 0,
            reviewsCount: 0,
          },
        };
      } catch (err) {
        return {
          ok: false,
          errorKey: "invalidYaml",
          details: err instanceof Error ? err.message : "Invalid YAML",
        };
      }
    }
    const bundle = wrapped.data.bundle;
    if ("exportVersion" in bundle) {
      return {
        ok: true,
        format: "v2",
        payload: wrapped.data,
        summary: {
          cycleId: bundle.spec.system_state.cycle_id,
          dailyLogsCount: bundle.dailyLogs.length,
          reviewsCount: bundle.weeklyReviews.length,
        },
      };
    }
    return {
      ok: true,
      format: "legacy",
      payload: wrapped.data,
      summary: {
        cycleId: bundle.spec.system_state.cycle_id,
        dailyLogsCount: bundle.daily_logs.length,
        reviewsCount: bundle.weekly_reviews.length,
      },
    };
  }

  const v2Bundle = ExportBundleSchema.safeParse(parsedJson);
  if (v2Bundle.success) {
    return {
      ok: true,
      format: "v2",
      payload: { mode: "replace_all", bundle: v2Bundle.data },
      summary: {
        cycleId: v2Bundle.data.spec.system_state.cycle_id,
        dailyLogsCount: v2Bundle.data.dailyLogs.length,
        reviewsCount: v2Bundle.data.weeklyReviews.length,
      },
    };
  }

  const legacyBundle = LegacyPrototypeExportSchema.safeParse(parsedJson);
  if (legacyBundle.success) {
    return {
      ok: true,
      format: "legacy",
      payload: { mode: "replace_all", bundle: legacyBundle.data },
      summary: {
        cycleId: legacyBundle.data.spec.system_state.cycle_id,
        dailyLogsCount: legacyBundle.data.daily_logs.length,
        reviewsCount: legacyBundle.data.weekly_reviews.length,
      },
    };
  }

  const firstIssue = v2Bundle.error.issues[0]?.message;
  if (firstIssue !== undefined) {
    return {
      ok: false,
      errorKey: "invalidBundle",
      details: firstIssue,
    };
  }
  return {
    ok: false,
    errorKey: "invalidBundle",
  };
}

export function buildExportFilename(
  username: string,
  todayIso: IsoDate,
): string {
  const safeUser = username.replace(/[^a-zA-Z0-9_-]/g, "_") || "user";
  return `coherence-backup-${safeUser}-${todayIso}.json`;
}
