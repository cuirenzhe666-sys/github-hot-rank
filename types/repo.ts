export type Period = "daily" | "weekly" | "monthly";

export type SortOption = "hot" | "delta" | "stars";

export type DeltaSource =
  | "trending"
  | "weekly_estimate"
  | "created_velocity"
  | "active_estimate";

export type RepoOrigin = "trending" | "new" | "active";

export interface HotScoreBreakdown {
  total: number;
  /** 0 - 1 normalized period star delta */
  deltaNorm: number;
  /** Weighted contribution (0 - 60) */
  deltaWeighted: number;
  /** 0 - 1 normalized log10(totalStars + 1) */
  logStarsNorm: number;
  /** Weighted contribution (0 - 20) */
  logStarsWeighted: number;
  /** Raw fork/star ratio */
  forkRatioRaw: number;
  /** 0 - 1 normalized fork/star ratio (capped at 0.35) */
  forkRatioNorm: number;
  /** Weighted contribution (0 - 10) */
  forkRatioWeighted: number;
  /** Hours since last push (null when unknown from Trending HTML) */
  hoursSincePush: number | null;
  /** 0 - 1 exponential freshness score */
  freshnessNorm: number;
  /** Weighted contribution (0 - 10) */
  freshnessWeighted: number;
}

export interface TrendingRepo {
  id: string;
  rank: number;
  owner: string;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  language: string | null;
  languageColor: string;
  stars: number;
  forks: number;
  periodStars: number;
  deltaSource: DeltaSource;
  origins: RepoOrigin[];
  topics: string[];
  license: string | null;
  pushedAt: string | null;
  createdAt: string | null;
  avatarUrl: string | null;
  openIssues: number | null;
  hotScore: number;
  scoreBreakdown: HotScoreBreakdown;
  aiComment?: string | null;
}

export interface LanguageDistributionItem {
  language: string;
  color: string;
  count: number;
  percentage: number;
}

export interface RateLimitInfo {
  remaining: number | null;
  limit: number | null;
  resetAt: string | null;
}

export interface TrendingMeta {
  period: Period;
  cachedAt: string;
  expiresAt: string;
  stale: boolean;
  staleReason: string | null;
  trendingSuccess: boolean;
  trendingFallback: boolean;
  searchSuccess: boolean;
  searchError: string | null;
  totalCount: number;
  totalPeriodStars: number;
  languageTop5: LanguageDistributionItem[];
  allLanguages: LanguageDistributionItem[];
  rateLimit: RateLimitInfo | null;
  llmEnabled: boolean;
  refreshCooldownSeconds: number;
}

export interface TrendingResponse {
  repos: TrendingRepo[];
  meta: TrendingMeta;
}

export interface StarHistoryPoint {
  date: string;
  stars: number;
  dailyDelta: number;
}

export interface RepoLanguageShare {
  language: string;
  bytes: number;
  percentage: number;
  color: string;
}

export interface RepoDetailResponse {
  fullName: string;
  owner: string;
  name: string;
  url: string;
  homepage: string | null;
  description: string | null;
  language: string | null;
  languageColor: string;
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  defaultBranch: string;
  license: string | null;
  topics: string[];
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  avatarUrl: string | null;
  languages: RepoLanguageShare[];
  readme: string | null;
  readmeError: string | null;
  starHistory: StarHistoryPoint[];
  starHistoryMode: "stargazers" | "estimated";
  starHistoryNote: string;
  cachedAt: string;
  stale: boolean;
  rateLimit: RateLimitInfo | null;
}

export interface FilterState {
  period: Period;
  langs: string[];
  q: string;
  minStars: number;
  sort: SortOption;
  favoritesOnly: boolean;
}
