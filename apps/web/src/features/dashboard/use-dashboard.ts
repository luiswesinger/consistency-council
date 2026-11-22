import {
  ANALYTICS_ROUTES,
  type ExportBundleResponse,
  type GetAnalyticsOverviewResponse,
  type GetOkrProgressResponse,
  type GetTrendsResponse,
  type GetWeeklyTelemetryResponse,
  type ImportBundleBody,
  type ImportBundleResponse,
  type IsoDate,
  type ListPatchesResponse,
  type ListWeeklyReviewsResponse,
  type SpecResponse,
  TRACKING_ROUTES,
} from "@coherence/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError, apiRequest } from "../../lib/api-client.js";

export const DASHBOARD_QUERY_KEYS = {
  okrs: ["dashboard", "okrs"] as const,
  trends: ["dashboard", "trends"] as const,
  overview: (refDate: IsoDate) => ["dashboard", "overview", refDate] as const,
  weeklyTelemetry: ["dashboard", "weekly-telemetry"] as const,
  patches: ["dashboard", "patches"] as const,
  weeklyReviews: ["dashboard", "weekly-reviews"] as const,
  spec: ["dashboard", "spec"] as const,
};

export function useOkrProgress() {
  return useQuery<GetOkrProgressResponse>({
    queryKey: DASHBOARD_QUERY_KEYS.okrs,
    queryFn: () =>
      apiRequest<GetOkrProgressResponse>(ANALYTICS_ROUTES.okrProgress),
  });
}

export function useAnalyticsTrends() {
  return useQuery<GetTrendsResponse>({
    queryKey: DASHBOARD_QUERY_KEYS.trends,
    queryFn: () => apiRequest<GetTrendsResponse>(ANALYTICS_ROUTES.trends),
  });
}

export function useAnalyticsOverview(refDate: IsoDate, enabled = true) {
  return useQuery<GetAnalyticsOverviewResponse>({
    queryKey: DASHBOARD_QUERY_KEYS.overview(refDate),
    queryFn: () =>
      apiRequest<GetAnalyticsOverviewResponse>(
        `${ANALYTICS_ROUTES.overview}?refDate=${encodeURIComponent(refDate)}`,
      ),
    enabled,
  });
}

export function useWeeklyTelemetry() {
  return useQuery<GetWeeklyTelemetryResponse | null>({
    queryKey: DASHBOARD_QUERY_KEYS.weeklyTelemetry,
    queryFn: async () => {
      try {
        return await apiRequest<GetWeeklyTelemetryResponse>(
          TRACKING_ROUTES.weeklyTelemetry,
        );
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          return null;
        }
        throw err;
      }
    },
  });
}

export function usePatches() {
  return useQuery<ListPatchesResponse>({
    queryKey: DASHBOARD_QUERY_KEYS.patches,
    queryFn: () => apiRequest<ListPatchesResponse>(TRACKING_ROUTES.patches),
  });
}

export function useWeeklyReviews() {
  return useQuery<ListWeeklyReviewsResponse>({
    queryKey: DASHBOARD_QUERY_KEYS.weeklyReviews,
    queryFn: () =>
      apiRequest<ListWeeklyReviewsResponse>(TRACKING_ROUTES.weeklyReviews),
  });
}

export function useOptionalSpec() {
  return useQuery<SpecResponse | null>({
    queryKey: DASHBOARD_QUERY_KEYS.spec,
    queryFn: async () => {
      try {
        return await apiRequest<SpecResponse>(TRACKING_ROUTES.spec);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          return null;
        }
        throw err;
      }
    },
  });
}

export function useDashboardKpis() {
  const telemetryQuery = useWeeklyTelemetry();
  const patchesQuery = usePatches();
  const openPatchesCount = (patchesQuery.data ?? []).filter(
    (patch) => patch.status === "OPEN",
  ).length;

  return {
    weeklySummary: telemetryQuery.data ?? null,
    openPatchesCount,
    isLoading: telemetryQuery.isLoading || patchesQuery.isLoading,
    isError: telemetryQuery.isError || patchesQuery.isError,
  };
}

export function useExportBundle() {
  return useMutation({
    mutationFn: () =>
      apiRequest<ExportBundleResponse>(TRACKING_ROUTES.exportBundle),
  });
}

export function useImportBundle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ImportBundleBody) =>
      apiRequest<ImportBundleResponse>(TRACKING_ROUTES.importBundle, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
    },
  });
}
