"use client";

import {
  Bookmark,
  Clock,
  ExternalLink,
  Flame,
  GitCompareArrows,
  GitFork,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  getHeatGradientClass,
  getHeatLabel,
  HOT_SCORE_FORMULA_TEXT,
} from "@/lib/hot-score";
import {
  formatCompactNumber,
  formatExactNumber,
  formatRelativeTime,
  getDeltaSourceLabel,
  getPeriodLabel,
} from "@/lib/utils";
import type { Period, TrendingRepo } from "@/types/repo";

interface RepoCardProps {
  repo: TrendingRepo;
  displayRank: number;
  period: Period;
  isFavorite: boolean;
  isCompared: boolean;
  compareFull: boolean;
  onSelect: (repo: TrendingRepo) => void;
  onToggleFavorite: (fullName: string) => void;
  onToggleCompare: (repo: TrendingRepo) => void;
}

function getRankBadgeClass(rank: number): string {
  if (rank === 1)
    return "border-[#f0883e]/60 bg-gradient-to-br from-[#ff7b72]/30 to-[#d29922]/30 text-[#ffa657]";
  if (rank === 2)
    return "border-[#c9d1d9]/40 bg-[#c9d1d9]/15 text-[#f0f6fc]";
  if (rank === 3)
    return "border-[#b07219]/60 bg-[#b07219]/25 text-[#e3b341]";
  return "border-[#30363d] bg-[#0d1117] text-[#8b949e]";
}

export function RepoCard({
  repo,
  displayRank,
  period,
  isFavorite,
  isCompared,
  compareFull,
  onSelect,
  onToggleFavorite,
  onToggleCompare,
}: RepoCardProps) {
  const periodLabel = getPeriodLabel(period);
  const heatGradient = getHeatGradientClass(repo.hotScore);
  const heatLabel = getHeatLabel(repo.hotScore);
  const isEstimated = repo.deltaSource !== "trending";
  const b = repo.scoreBreakdown;

  return (
    <article
      onClick={() => onSelect(repo)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(repo);
        }
      }}
      className={`group relative flex h-full cursor-pointer flex-col rounded-xl border bg-[#161b22] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1a2029] hover:shadow-[0_8px_28px_rgba(0,0,0,0.45)] focus:outline-none focus:ring-2 focus:ring-[#2ea043]/60 ${
        isCompared
          ? "border-[#2ea043] ring-1 ring-[#2ea043]/40"
          : "border-[#30363d] hover:border-[#58a6ff]/50"
      }`}
    >
      {/* Top row: Rank + owner/repo + action buttons */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className={`mt-0.5 inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-md border px-1.5 font-mono text-xs font-bold ${getRankBadgeClass(
              displayRank
            )}`}
          >
            {displayRank}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-[#58a6ff] group-hover:text-[#79c0ff]">
                <span className="font-normal text-[#8b949e]">{repo.owner}/</span>
                {repo.name}
              </span>
              <a
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 text-[#6e7681] transition-colors hover:text-[#e6edf3]"
                aria-label={`在 GitHub 打开 ${repo.fullName}`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {repo.origins.includes("new") && (
                <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                  新星
                </Badge>
              )}
              {repo.origins.includes("trending") && (
                <Badge variant="heat" className="px-1.5 py-0 text-[10px]">
                  <Flame className="h-2.5 w-2.5" />
                  Trending
                </Badge>
              )}
              {repo.language && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#c9d1d9]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/10"
                    style={{ backgroundColor: repo.languageColor }}
                  />
                  <span className="max-w-[90px] truncate">{repo.language}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className="flex shrink-0 items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onToggleCompare(repo)}
                disabled={!isCompared && compareFull}
                aria-label={isCompared ? "取消对比" : "加入对比"}
                aria-pressed={isCompared}
                className={`rounded-md border p-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  isCompared
                    ? "border-[#2ea043]/60 bg-[#2ea043]/20 text-[#3fb950]"
                    : "border-transparent text-[#8b949e] hover:border-[#30363d] hover:bg-[#21262d] hover:text-[#e6edf3]"
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isCompared
                ? "取消对比"
                : compareFull
                  ? "最多同时对比 3 个项目"
                  : "加入项目对比"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onToggleFavorite(repo.fullName)}
                aria-label={isFavorite ? "取消收藏" : "收藏项目"}
                aria-pressed={isFavorite}
                className={`rounded-md border p-1.5 transition-colors ${
                  isFavorite
                    ? "border-[#d29922]/60 bg-[#d29922]/20 text-[#e3b341]"
                    : "border-transparent text-[#8b949e] hover:border-[#30363d] hover:bg-[#21262d] hover:text-[#e6edf3]"
                }`}
              >
                <Bookmark
                  className="h-3.5 w-3.5"
                  fill={isFavorite ? "currentColor" : "none"}
                />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isFavorite ? "取消收藏" : "收藏（保存在本地）"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Description */}
      <p className="mt-2.5 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-[#8b949e] sm:text-[13px]">
        {repo.description || "暂无项目描述"}
      </p>

      {/* Optional LLM one-line comment */}
      {repo.aiComment && (
        <div className="mt-2 flex items-start gap-1.5 rounded-md border border-[#f0883e]/25 bg-[#f0883e]/10 px-2.5 py-1.5 text-[11px] leading-snug text-[#ffa657]">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
          <span>{repo.aiComment}</span>
        </div>
      )}

      {/* Topics */}
      {repo.topics.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {repo.topics.slice(0, 4).map((topic) => (
            <Badge key={topic} variant="topic" className="max-w-[120px] truncate px-1.5 py-0 text-[10px]">
              {topic}
            </Badge>
          ))}
          {repo.topics.length > 4 && (
            <span className="px-1 text-[10px] text-[#6e7681]">
              +{repo.topics.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Hot Score progress bar with hover formula breakdown */}
      <div className="mt-auto pt-3.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className="rounded-lg border border-[#21262d] bg-[#0d1117]/75 px-2.5 py-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-[#c9d1d9]">
                  <Flame className="h-3.5 w-3.5 text-[#f0883e]" />
                  Hot Score
                  <span className="rounded bg-[#21262d] px-1 py-0.2 text-[10px] text-[#8b949e]">
                    {heatLabel}
                  </span>
                </span>
                <span className="heat-gradient-text font-mono text-sm font-bold">
                  {repo.hotScore.toFixed(1)}
                  <span className="text-[10px] font-normal text-[#6e7681]">
                    {" "}
                    / 100
                  </span>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#21262d]">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${heatGradient} transition-all duration-500`}
                  style={{ width: `${Math.max(4, Math.min(100, repo.hotScore))}%` }}
                />
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs space-y-2 p-3">
            <p className="text-[11px] font-semibold text-[#f0f6fc]">
              热度评分公式
            </p>
            <p className="text-[11px] leading-relaxed text-[#8b949e]">
              {HOT_SCORE_FORMULA_TEXT}
            </p>
            <div className="space-y-1 border-t border-[#30363d] pt-2 font-mono text-[11px]">
              <div className="flex justify-between gap-4">
                <span className="text-[#8b949e]">周期新增 ×0.6</span>
                <span className="text-[#ffa657]">
                  {b.deltaNorm.toFixed(2)} → {b.deltaWeighted.toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#8b949e]">log(总Star) ×0.2</span>
                <span className="text-[#58a6ff]">
                  {b.logStarsNorm.toFixed(2)} → {b.logStarsWeighted.toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#8b949e]">Fork/Star比 ×0.1</span>
                <span className="text-[#3fb950]">
                  {(b.forkRatioRaw * 100).toFixed(1)}% → {b.forkRatioWeighted.toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#8b949e]">推送新鲜度 ×0.1</span>
                <span className="text-[#e3b341]">
                  {b.freshnessNorm.toFixed(2)} → {b.freshnessWeighted.toFixed(1)}
                </span>
              </div>
            </div>
          </TooltipContent>
        </Tooltip>

        {/* Bottom metrics row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs text-[#8b949e]">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center gap-1 font-mono text-[#e6edf3]"
              title={`总 Star：${formatExactNumber(repo.stars)}`}
            >
              <Star className="h-3.5 w-3.5 text-[#d29922]" />
              {formatCompactNumber(repo.stars)}
            </span>
            <span
              className="inline-flex items-center gap-1 font-mono"
              title={`Fork：${formatExactNumber(repo.forks)}`}
            >
              <GitFork className="h-3.5 w-3.5 text-[#8b949e]" />
              {formatCompactNumber(repo.forks)}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${
                    isEstimated
                      ? "bg-[#d29922]/15 text-[#e3b341]"
                      : "bg-[#2ea043]/15 text-[#3fb950]"
                  }`}
                >
                  <TrendingUp className="h-3 w-3" />
                  +{formatCompactNumber(repo.periodStars)}
                  {isEstimated && <span className="ml-0.5 text-[9px]">估</span>}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {periodLabel}新增 Star：{formatExactNumber(repo.periodStars)}（来源：{getDeltaSourceLabel(repo.deltaSource)}）
              </TooltipContent>
            </Tooltip>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-[#6e7681]">
            <Clock className="h-3 w-3" />
            {formatRelativeTime(repo.pushedAt)}
          </span>
        </div>
      </div>
    </article>
  );
}
