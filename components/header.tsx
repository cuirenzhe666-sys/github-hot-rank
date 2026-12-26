"use client";

import {
  Bookmark,
  FileText,
  Flame,
  RefreshCw,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InstallAppButton } from "@/components/pwa-client";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatClockTime } from "@/lib/utils";
import type { TrendingMeta } from "@/types/repo";

interface HeaderProps {
  meta: TrendingMeta | null;
  loading: boolean;
  refreshing: boolean;
  cooldownLeft: number;
  favoritesCount: number;
  favoritesOnly: boolean;
  onToggleFavorites: () => void;
  onRefresh: () => void;
  onOpenReport: () => void;
  canOpenReport: boolean;
}

export function Header({
  meta,
  loading,
  refreshing,
  cooldownLeft,
  favoritesCount,
  favoritesOnly,
  onToggleFavorites,
  onRefresh,
  onOpenReport,
  canOpenReport,
}: HeaderProps) {
  const formatCooldown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}分${s.toString().padStart(2, "0")}秒` : `${s}秒`;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#30363d]/90 bg-[#0d1117]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#f0883e]/40 bg-gradient-to-br from-[#ff7b72]/25 via-[#f0883e]/20 to-[#2ea043]/20 shadow-inner">
            <Flame className="h-5 w-5 text-[#ff7b72]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-tight text-[#f0f6fc] sm:text-lg">
                GitHub 热门项目<span className="heat-gradient-text">热度榜</span>
              </h1>
              <Badge variant="default" className="hidden text-[11px] sm:inline-flex">
                <ShieldCheck className="h-3 w-3" />
                实时代理
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#8b949e]">
              <span>Top 50 实时开源趋势洞察</span>
              {meta?.cachedAt && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  更新于 {formatClockTime(meta.cachedAt)}
                </span>
              )}
              {meta?.rateLimit?.remaining !== null &&
                meta?.rateLimit?.remaining !== undefined &&
                meta?.rateLimit?.limit !== null &&
                meta?.rateLimit?.limit !== undefined && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="hidden cursor-help items-center gap-1 font-mono text-[11px] text-[#8b949e] md:inline-flex">
                        配额 {meta.rateLimit.remaining}/{meta.rateLimit.limit}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      GitHub Search API 剩余配额（服务端每 10 分钟缓存，配置 GITHUB_TOKEN 可提升上限）
                    </TooltipContent>
                  </Tooltip>
                )}
            </div>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <InstallAppButton />

          <Button
            variant={favoritesOnly ? "default" : "outline"}
            size="sm"
            onClick={onToggleFavorites}
            className="gap-1.5"
            aria-pressed={favoritesOnly}
          >
            <Bookmark
              className="h-3.5 w-3.5"
              fill={favoritesOnly ? "currentColor" : "none"}
            />
            <span>收藏</span>
            <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] leading-none">
              {favoritesCount}
            </span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={onOpenReport}
            disabled={!canOpenReport}
            className="gap-1.5"
          >
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">生成周报</span>
            <span className="sm:hidden">周报</span>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRefresh}
                  disabled={loading || refreshing || cooldownLeft > 0}
                  className="gap-1.5 border-[#2ea043]/40 hover:border-[#3fb950]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  />
                  <span>
                    {refreshing
                      ? "刷新中..."
                      : cooldownLeft > 0
                        ? formatCooldown(cooldownLeft)
                        : "刷新"}
                  </span>
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {cooldownLeft > 0
                ? `手动刷新有 5 分钟缓存保护，${formatCooldown(cooldownLeft)}后可再次强刷`
                : "强制重新拉取最新 GitHub 热度数据（5 分钟冷却）"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}
