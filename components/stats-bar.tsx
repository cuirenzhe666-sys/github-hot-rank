"use client";

import {
  AlertTriangle,
  Database,
  Flame,
  Layers,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCacheAgeMinutes,
  formatCompactNumber,
  formatExactNumber,
  getPeriodLabel,
} from "@/lib/utils";
import type { Period, TrendingMeta } from "@/types/repo";

interface StatsBarProps {
  meta: TrendingMeta | null;
  filteredCount: number;
  filteredDeltaTotal: number;
  period: Period;
  loading: boolean;
  selectedLangs: string[];
  onToggleLanguage: (lang: string) => void;
}

export function StatsBar({
  meta,
  filteredCount,
  filteredDeltaTotal,
  period,
  loading,
  selectedLangs,
  onToggleLanguage,
}: StatsBarProps) {
  const periodLabel = getPeriodLabel(period);
  const cacheAgeMin = meta ? formatCacheAgeMinutes(meta.cachedAt) : 0;
  const isPeriodSwitching = Boolean(loading && meta && meta.period !== period);

  if (loading && !meta) {
    return (
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-[#30363d] bg-[#161b22] p-4"
          >
            <Skeleton className="mb-2 h-3.5 w-20" />
            <Skeleton className="h-7 w-28" />
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className="space-y-3">
      {/* Status / Cache / Degradation banners */}
      {meta?.stale && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#d29922]/50 bg-[#d29922]/10 px-3.5 py-2.5 text-xs text-[#e3b341]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="font-medium">
            数据来自 {cacheAgeMin} 分钟前
          </span>
          <span className="text-[#e3b341]/90">
            {meta.staleReason || "当前展示服务端缓存快照，请稍后重试刷新。"}
          </span>
        </div>
      )}

      {!meta?.stale && meta?.staleReason && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#58a6ff]/40 bg-[#388bfd]/10 px-3.5 py-2 text-xs text-[#79c0ff]">
          <Database className="h-3.5 w-3.5 shrink-0" />
          <span>{meta.staleReason}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        {/*上榜总数*/}
        <div className="rounded-xl border border-[#30363d] bg-[#161b22]/90 p-4 transition-colors hover:border-[#484f58] lg:col-span-2">
          <div className="flex items-center justify-between text-xs text-[#8b949e]">
            <span>上榜项目</span>
            <Layers className="h-3.5 w-3.5 text-[#3fb950]" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold text-[#f0f6fc]">
              {filteredCount}
            </span>
            {meta && filteredCount !== meta.totalCount && (
              <span className="font-mono text-xs text-[#8b949e]">
                / {meta.totalCount}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-[#8b949e]">
            {meta?.trendingSuccess ? "融合 Trending + API" : "API 速率估算"}
          </p>
        </div>

        {/*新增 Star 合计*/}
        <div className="rounded-xl border border-[#30363d] bg-[#161b22]/90 p-4 transition-colors hover:border-[#484f58] lg:col-span-3">
          <div className="flex items-center justify-between text-xs text-[#8b949e]">
            <span>{periodLabel}新增 Star 合计</span>
            <TrendingUp className="h-3.5 w-3.5 text-[#f0883e]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            {isPeriodSwitching ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <span className="heat-gradient-text font-mono text-2xl font-bold">
                  +{formatCompactNumber(filteredDeltaTotal)}
                </span>
                <span className="hidden font-mono text-[11px] text-[#8b949e] xl:inline">
                  ({formatExactNumber(filteredDeltaTotal)})
                </span>
              </>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {meta?.trendingFallback ? (
              <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                近7天÷7估算
              </Badge>
            ) : (
              <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                含 Trending 实时值
              </Badge>
            )}
            {meta?.llmEnabled && (
              <Badge variant="heat" className="px-1.5 py-0 text-[10px]">
                <Sparkles className="h-2.5 w-2.5" />
                AI 点评已启用
              </Badge>
            )}
          </div>
        </div>

        {/*语言分布 Top 5*/}
        <div className="rounded-xl border border-[#30363d] bg-[#161b22]/90 p-4 transition-colors hover:border-[#484f58] sm:col-span-2 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-[#8b949e]">
              <Flame className="h-3.5 w-3.5 text-[#ff7b72]" />
              <span>语言分布 Top 5</span>
              <span className="text-[11px] text-[#6e7681]">（点击筛选）</span>
            </div>
            {meta?.cachedAt && (
              <span className="text-[11px] text-[#6e7681]">
                {cacheAgeMin === 0 ? "刚刚更新" : `${cacheAgeMin} 分钟前更新`} · 10 分钟缓存
              </span>
            )}
          </div>

          {meta && meta.languageTop5.length > 0 ? (
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="h-[68px] w-full min-w-0 md:w-[44%]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={meta.languageTop5}
                    margin={{ top: 2, right: 4, bottom: 0, left: 4 }}
                  >
                    <XAxis
                      dataKey="language"
                      tick={{ fill: "#8b949e", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      tickFormatter={(v: string) =>
                        v.length > 9 ? `${v.slice(0, 8)}…` : v
                      }
                    />
                    <YAxis hide />
                    <RechartsTooltip
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                      contentStyle={{
                        backgroundColor: "#1c2128",
                        border: "1px solid #30363d",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#e6edf3",
                      }}
                      formatter={(val: number) => [`${val} 个项目`, "上榜数"]}
                    />
                    <Bar
                      dataKey="count"
                      radius={[4, 4, 0, 0]}
                      onClick={(data) => {
                        if (data?.language && data.language !== "Other") {
                          onToggleLanguage(data.language);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {meta.languageTop5.map((entry) => (
                        <Cell
                          key={entry.language}
                          fill={entry.color}
                          fillOpacity={
                            selectedLangs.length === 0 ||
                            selectedLangs.includes(entry.language)
                              ? 0.9
                              : 0.3
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-1 flex-wrap gap-1.5">
                {meta.languageTop5.map((item) => {
                  const active = selectedLangs.includes(item.language);
                  const clickable = item.language !== "Other";
                  return (
                    <button
                      key={item.language}
                      type="button"
                      disabled={!clickable}
                      onClick={() => clickable && onToggleLanguage(item.language)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "border-[#2ea043] bg-[#2ea043]/20 text-[#f0f6fc]"
                          : "border-[#30363d] bg-[#0d1117]/70 text-[#c9d1d9] hover:border-[#8b949e] hover:bg-[#21262d]"
                      } ${!clickable ? "cursor-default opacity-75" : ""}`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="max-w-[96px] truncate">{item.language}</span>
                      <span className="font-mono text-[11px] text-[#8b949e]">
                        {item.count} ({item.percentage}%)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex h-[68px] items-center text-xs text-[#6e7681]">
              暂无语言统计数据
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
