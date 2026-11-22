import type {
  GetAnalyticsOverviewResponse,
  GetOkrProgressResponse,
  GetTrendsResponse,
  IsoDate,
} from "@coherence/contracts";

export interface AnalyticsService {
  getOkrProgress(userId: string): Promise<GetOkrProgressResponse>;
  getTrends(userId: string): Promise<GetTrendsResponse>;
  getOverview(
    userId: string,
    refDate?: IsoDate,
  ): Promise<GetAnalyticsOverviewResponse>;
}
