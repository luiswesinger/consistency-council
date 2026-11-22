import type {
  ExportBundleResponse,
  GetDailyResponse,
  GetWeeklyTelemetryResponse,
  ImportBundleBody,
  ImportBundleResponse,
  IsoDate,
  IsoWeekId,
  ListPatchesResponse,
  ListWeeklyReviewsResponse,
  LogAntiGoalBody,
  LogAntiGoalResponse,
  LogDailyBody,
  LogDailyResponse,
  SaveSpecBody,
  SaveSpecJsonBody,
  SaveSpecResponse,
  SpecResponse,
  SpecRevisionItem,
  SpecValidateResponse,
  SubmitWeeklyReviewBody,
  SubmitWeeklyReviewResponse,
  UpdatePatchBody,
  UpdatePatchResponse,
} from "@coherence/contracts";

export interface TrackingService {
  getSpec(userId: string): Promise<SpecResponse>;
  validateSpecYaml(body: SaveSpecBody): SpecValidateResponse;
  saveSpecYaml(userId: string, body: SaveSpecBody): Promise<SaveSpecResponse>;
  saveSpecJson(
    userId: string,
    body: SaveSpecJsonBody,
  ): Promise<SaveSpecResponse>;
  listSpecRevisions(userId: string): Promise<SpecRevisionItem[]>;
  getDaily(userId: string, logDate?: IsoDate): Promise<GetDailyResponse>;
  logDaily(userId: string, body: LogDailyBody): Promise<LogDailyResponse>;
  logAntiGoal(
    userId: string,
    body: LogAntiGoalBody,
  ): Promise<LogAntiGoalResponse>;
  getWeeklyTelemetry(
    userId: string,
    weekId?: IsoWeekId,
  ): Promise<GetWeeklyTelemetryResponse>;
  submitWeeklyReview(
    userId: string,
    body: SubmitWeeklyReviewBody,
  ): Promise<SubmitWeeklyReviewResponse>;
  listWeeklyReviews(userId: string): Promise<ListWeeklyReviewsResponse>;
  listPatches(userId: string): Promise<ListPatchesResponse>;
  updatePatchStatus(
    userId: string,
    patchId: number,
    body: UpdatePatchBody,
  ): Promise<UpdatePatchResponse>;
  exportBundle(userId: string): Promise<ExportBundleResponse>;
  importBundle(
    userId: string,
    body: ImportBundleBody,
  ): Promise<ImportBundleResponse>;
}
