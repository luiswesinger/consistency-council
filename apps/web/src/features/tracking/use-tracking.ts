import {
  type DeleteDailyLogResponse,
  type ExportBundleResponse,
  type GetDailyResponse,
  type GetWeeklyReviewReportResponse,
  type GetWeeklyTelemetryResponse,
  type ImportBundleBody,
  type ImportBundleResponse,
  type IsoDate,
  type IsoWeekId,
  type ListPatchesResponse,
  type ListWeeklyReviewsResponse,
  type LogAntiGoalBody,
  type LogAntiGoalResponse,
  type LogDailyBody,
  type LogDailyResponse,
  type SaveSpecBody,
  type SaveSpecJsonBody,
  type SaveSpecResponse,
  type SpecResponse,
  type SpecRevisionItem,
  type SpecValidateResponse,
  type SubmitWeeklyReviewBody,
  type SubmitWeeklyReviewResponse,
  TRACKING_ROUTES,
  type UpdatePatchBody,
  type UpdatePatchResponse,
} from "@coherence/contracts";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "../../lib/api-client.js";
import { applyOptimisticAntiGoalUpdate } from "./tracking-helpers.js";

export const TRACKING_QUERY_KEYS = {
  all: ["tracking"] as const,
  spec: ["tracking", "spec"] as const,
  specRevisions: ["tracking", "spec", "revisions"] as const,
  daily: (logDate: IsoDate) => ["tracking", "daily", logDate] as const,
  weeklyTelemetry: (weekId: IsoWeekId) =>
    ["tracking", "telemetry", weekId] as const,
  weeklyReviews: ["tracking", "reviews"] as const,
  weeklyReviewReport: (weekId: IsoWeekId) =>
    ["tracking", "reviews", "report", weekId] as const,
  patches: ["tracking", "patches"] as const,
};

function invalidateTrackingAndAnalytics(
  queryClient: ReturnType<typeof useQueryClient>,
): void {
  void queryClient.invalidateQueries({ queryKey: TRACKING_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: ["analytics"] });
  void queryClient.invalidateQueries({ queryKey: ["okrs"] });
}

export function useSpec() {
  return useQuery<SpecResponse>({
    queryKey: TRACKING_QUERY_KEYS.spec,
    queryFn: () => apiRequest<SpecResponse>(TRACKING_ROUTES.spec),
  });
}

export function useSpecRevisions() {
  return useQuery<SpecRevisionItem[]>({
    queryKey: TRACKING_QUERY_KEYS.specRevisions,
    queryFn: () =>
      apiRequest<SpecRevisionItem[]>(TRACKING_ROUTES.specRevisions),
  });
}

export function useDaily(logDate: IsoDate) {
  return useQuery<GetDailyResponse>({
    queryKey: TRACKING_QUERY_KEYS.daily(logDate),
    queryFn: () =>
      apiRequest<GetDailyResponse>(
        `${TRACKING_ROUTES.daily}?logDate=${encodeURIComponent(logDate)}`,
      ),
    placeholderData: keepPreviousData,
  });
}

export function useWeeklyTelemetry(weekId: IsoWeekId) {
  return useQuery<GetWeeklyTelemetryResponse>({
    queryKey: TRACKING_QUERY_KEYS.weeklyTelemetry(weekId),
    queryFn: () =>
      apiRequest<GetWeeklyTelemetryResponse>(
        `${TRACKING_ROUTES.weeklyTelemetry}?weekId=${encodeURIComponent(weekId)}`,
      ),
  });
}

export function useWeeklyReviews() {
  return useQuery<ListWeeklyReviewsResponse>({
    queryKey: TRACKING_QUERY_KEYS.weeklyReviews,
    queryFn: () =>
      apiRequest<ListWeeklyReviewsResponse>(TRACKING_ROUTES.weeklyReviews),
  });
}

export function fetchWeeklyReviewReport(
  weekId: IsoWeekId,
): Promise<GetWeeklyReviewReportResponse> {
  return apiRequest<GetWeeklyReviewReportResponse>(
    TRACKING_ROUTES.weeklyReviewReport(weekId),
  );
}

export function useWeeklyReviewReport(weekId: IsoWeekId, enabled = true) {
  return useQuery<GetWeeklyReviewReportResponse>({
    queryKey: TRACKING_QUERY_KEYS.weeklyReviewReport(weekId),
    queryFn: () => fetchWeeklyReviewReport(weekId),
    enabled,
  });
}

export function usePatches() {
  return useQuery<ListPatchesResponse>({
    queryKey: TRACKING_QUERY_KEYS.patches,
    queryFn: () => apiRequest<ListPatchesResponse>(TRACKING_ROUTES.patches),
  });
}

export function useValidateSpecYaml() {
  return useMutation({
    mutationFn: (body: SaveSpecBody) =>
      apiRequest<SpecValidateResponse>(TRACKING_ROUTES.specValidate, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  });
}

export function useSaveSpecYaml() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveSpecBody) =>
      apiRequest<SaveSpecResponse>(TRACKING_ROUTES.spec, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}

export function useSaveSpecJson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveSpecJsonBody) =>
      apiRequest<SaveSpecResponse>(TRACKING_ROUTES.specJson, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}

export function useLogDaily() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LogDailyBody) =>
      apiRequest<LogDailyResponse>(TRACKING_ROUTES.dailyLog, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}

export function useDeleteDailyLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ logDate, habitId }: { logDate: IsoDate; habitId: string }) =>
      apiRequest<DeleteDailyLogResponse>(
        `${TRACKING_ROUTES.dailyLog}?logDate=${encodeURIComponent(logDate)}&habitId=${encodeURIComponent(habitId)}`,
        {
          method: "DELETE",
        },
      ),
    onSuccess: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}

export function useLogAntiGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LogAntiGoalBody) =>
      apiRequest<LogAntiGoalResponse>(TRACKING_ROUTES.antiGoalLog, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onMutate: async (body) => {
      const dailyKey = TRACKING_QUERY_KEYS.daily(body.logDate);
      await queryClient.cancelQueries({ queryKey: dailyKey });
      const previousDaily =
        queryClient.getQueryData<GetDailyResponse>(dailyKey);
      if (previousDaily) {
        queryClient.setQueryData<GetDailyResponse>(
          dailyKey,
          applyOptimisticAntiGoalUpdate(previousDaily, body),
        );
      }
      return { dailyKey, previousDaily };
    },
    onError: (_err, _body, context) => {
      if (context?.previousDaily) {
        queryClient.setQueryData<GetDailyResponse>(
          context.dailyKey,
          context.previousDaily,
        );
      }
    },
    onSettled: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}

export function useSubmitWeeklyReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitWeeklyReviewBody) =>
      apiRequest<SubmitWeeklyReviewResponse>(TRACKING_ROUTES.weeklyReviews, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}

export function useUpdatePatchStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      patchId,
      body,
    }: {
      patchId: number;
      body: UpdatePatchBody;
    }) =>
      apiRequest<UpdatePatchResponse>(TRACKING_ROUTES.patchById(patchId), {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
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
      invalidateTrackingAndAnalytics(queryClient);
    },
  });
}
