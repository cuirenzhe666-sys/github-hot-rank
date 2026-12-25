import type { HotScoreBreakdown, TrendingRepo } from "@/types/repo";
import { clamp } from "@/lib/utils";

/**
 * Hot Score = 周期新增 Star 归一 × 0.6
 *           + log10(总 Star + 1) 归一 × 0.2
 *           + Fork/Star 比归一 × 0.1
 *           + 最近推送新鲜度 × 0.1
 *
 * 输出范围：0 - 100（保留 1 位小数）
 */
export const HOT_SCORE_FORMULA_TEXT =
  "Hot Score = 周期新增 Star 归一 × 0.6 + log(总 Star) 归一 × 0.2 + Fork/Star 比 × 0.1 + 最近推送新鲜度 × 0.1";

export const HOT_SCORE_WEIGHTS = {
  delta: 0.6,
  logStars: 0.2,
  forkRatio: 0.1,
  freshness: 0.1,
} as const;

export interface ScorableCandidate {
  stars: number;
  forks: number;
  periodStars: number;
  pushedAt: string | null;
}

export function computeHotScoreBreakdown(
  item: ScorableCandidate,
  maxPeriodStars: number,
  maxStars: number,
  nowMs: number = Date.now()
): HotScoreBreakdown {
  // Use log1p normalization on period delta combined lightly with linear ratio so both
  // breakout stars and top-50 mid-tier repos retain crisp visual differentiation (0..100).
  // Wait: keep formula strictly traceable to "周期新增 Star 归一"
  const safeMaxDelta = Math.max(maxPeriodStars, 1);
  const safeDelta = Math.max(item.periodStars, 0);
  const deltaNorm = clamp(Math.log1p(safeDelta) / Math.log1p(safeMaxDelta), 0, 1);

  const safeMaxLogStars = Math.max(Math.log10(Math.max(maxStars, 1) + 1), 1);
  const logStarsNorm = clamp(
    Math.log10(Math.max(item.stars, 0) + 1) / safeMaxLogStars,
    0,
    1
  );

  const forkRatioRaw = item.stars > 0 ? item.forks / item.stars : 0;
  // Cap at 0.35 fork/star ratio so healthy community engagement scores up to 1.0
  const forkRatioNorm = clamp(forkRatioRaw / 0.35, 0, 1);

  let hoursSincePush: number | null = null;
  let freshnessNorm = 0.72; // Default baseline for active Trending HTML repos without pushed_at
  if (item.pushedAt) {
    const pushedMs = Date.parse(item.pushedAt);
    if (!Number.isNaN(pushedMs)) {
      hoursSincePush = Math.max(0, (nowMs - pushedMs) / 3600000);
      freshnessNorm = clamp(Math.exp(-hoursSincePush / 72), 0, 1);
    }
  }

  const deltaWeighted = deltaNorm * HOT_SCORE_WEIGHTS.delta * 100;
  const logStarsWeighted = logStarsNorm * HOT_SCORE_WEIGHTS.logStars * 100;
  const forkRatioWeighted = forkRatioNorm * HOT_SCORE_WEIGHTS.forkRatio * 100;
  const freshnessWeighted = freshnessNorm * HOT_SCORE_WEIGHTS.freshness * 100;
  const total = Math.round(
    clamp(
      deltaWeighted + logStarsWeighted + forkRatioWeighted + freshnessWeighted,
      0,
      100
    ) * 10
  ) / 10;

  return {
    total,
    deltaNorm: Math.round(deltaNorm * 1000) / 1000,
    deltaWeighted: Math.round(deltaWeighted * 10) / 10,
    logStarsNorm: Math.round(logStarsNorm * 1000) / 1000,
    logStarsWeighted: Math.round(logStarsWeighted * 10) / 10,
    forkRatioRaw: Math.round(forkRatioRaw * 1000) / 1000,
    forkRatioNorm: Math.round(forkRatioNorm * 1000) / 1000,
    forkRatioWeighted: Math.round(forkRatioWeighted * 10) / 10,
    hoursSincePush: hoursSincePush === null ? null : Math.round(hoursSincePush * 10) / 10,
    freshnessNorm: Math.round(freshnessNorm * 1000) / 1000,
    freshnessWeighted: Math.round(freshnessWeighted * 10) / 10,
  };
}

export function scoreAndRankRepos<T extends ScorableCandidate>(
  items: T[],
  nowMs: number = Date.now()
): Array<T & { hotScore: number; scoreBreakdown: HotScoreBreakdown; rank: number }> {
  const maxPeriodStars = items.reduce((m, i) => Math.max(m, i.periodStars), 1);
  const maxStars = items.reduce((m, i) => Math.max(m, i.stars), 1);

  const scored = items.map((item) => {
    const scoreBreakdown = computeHotScoreBreakdown(
      item,
      maxPeriodStars,
      maxStars,
      nowMs
    );
    return {
      ...item,
      hotScore: scoreBreakdown.total,
      scoreBreakdown,
      rank: 0,
    };
  });

  scored.sort((a, b) => {
    if (b.hotScore !== a.hotScore) return b.hotScore - a.hotScore;
    if (b.periodStars !== a.periodStars) return b.periodStars - a.periodStars;
    return b.stars - a.stars;
  });

  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

export function getHeatGradientClass(score: number): string {
  if (score >= 85) return "from-[#ff4d4f] via-[#ff7b72] to-[#f0883e]";
  if (score >= 70) return "from-[#ff7b72] via-[#f0883e] to-[#d29922]";
  if (score >= 55) return "from-[#f0883e] to-[#d29922]";
  return "from-[#2ea043] to-[#3fb950]";
}

export function getHeatLabel(score: number): string {
  if (score >= 88) return "爆火";
  if (score >= 75) return "飙升";
  if (score >= 60) return "热门";
  return "活跃";
}

export function sortRepos(
  repos: TrendingRepo[],
  sort: "hot" | "delta" | "stars"
): TrendingRepo[] {
  const copy = [...repos];
  if (sort === "delta") {
    copy.sort((a, b) => b.periodStars - a.periodStars || b.hotScore - a.hotScore);
  } else if (sort === "stars") {
    copy.sort((a, b) => b.stars - a.stars || b.hotScore - a.hotScore);
  } else {
    copy.sort((a, b) => b.hotScore - a.hotScore || b.periodStars - a.periodStars);
  }
  return copy;
}
