"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Calendar,
  ExternalLink,
  Eye,
  GitFork,
  Globe,
  Info,
  RefreshCw,
  Scale,
  Star,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCompactNumber,
  formatExactNumber,
  formatRelativeTime,
  isSafeHttpUrl,
  resolveReadmeUrl,
} from "@/lib/utils";
import type { Period, RepoDetailResponse, TrendingRepo } from "@/types/repo";

interface RepoDetailDrawerProps {
  repo: TrendingRepo | null;
  period: Period;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFavorite: boolean;
  onToggleFavorite: (fullName: string) => void;
}

export function RepoDetailDrawer({
  repo,
  period,
  open,
  onOpenChange,
  isFavorite,
  onToggleFavorite,
}: RepoDetailDrawerProps) {
  const [detail, setDetail] = useState<RepoDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!open || !repo) {
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    setDetail(null);

    const url = `/api/repo/${encodeURIComponent(repo.owner)}/${encodeURIComponent(
      repo.name
    )}?delta=${Math.round(repo.periodStars)}&period=${period}`;

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || `请求失败（HTTP ${res.status}）`);
        }
        return json as RepoDetailResponse;
      })
      .then((data) => {
        if (active) {
          setDetail(data);
        }
      })
      .catch((err) => {
        if (!active || err?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "加载仓库详情失败");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open, repo, period, retryToken]);

  const branch = detail?.defaultBranch ?? "main";
  const displayName = detail?.fullName ?? repo?.fullName ?? "项目详情";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-hidden p-0">
        {/* Sticky drawer header */}
        <div className="shrink-0 border-b border-[#30363d] bg-[#161b22] px-5 py-4 pr-14">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle className="break-all text-base sm:text-lg">
              {displayName}
            </SheetTitle>
            {detail?.stale && (
              <Badge variant="warning" className="text-[10px]">
                缓存降级
              </Badge>
            )}
          </div>
          <SheetDescription className="mt-1 line-clamp-2 text-xs text-[#8b949e]">
            {detail?.description ?? repo?.description ?? "暂无描述"}
          </SheetDescription>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {repo && (
              <Button
                variant={isFavorite ? "default" : "outline"}
                size="sm"
                onClick={() => onToggleFavorite(repo.fullName)}
                className="h-7 gap-1.5 text-xs"
              >
                <Bookmark
                  className="h-3.5 w-3.5"
                  fill={isFavorite ? "currentColor" : "none"}
                />
                {isFavorite ? "已收藏" : "收藏"}
              </Button>
            )}
            <Button variant="outline" size="sm" asChild className="h-7 gap-1.5 text-xs">
              <a
                href={detail?.url ?? repo?.url ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                GitHub 仓库
              </a>
            </Button>
            {detail?.homepage && isSafeHttpUrl(detail.homepage) && (
              <Button variant="outline" size="sm" asChild className="h-7 gap-1.5 text-xs">
                <a
                  href={detail.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Globe className="h-3.5 w-3.5" />
                  官网 / 文档
                </a>
              </Button>
            )}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {loading && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-lg" />
                ))}
              </div>
              <Skeleton className="h-56 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#f85149]/40 bg-[#f85149]/10 px-6 py-10 text-center">
              <AlertCircle className="mb-3 h-8 w-8 text-[#ff7b72]" />
              <p className="text-sm font-medium text-[#f0f6fc]">
                加载详情失败
              </p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8b949e]">
                {error}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRetryToken((c) => c + 1)}
                className="mt-4 gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                重试
              </Button>
            </div>
          )}

          {!loading && detail && (
            <>
              {/* Key Metrics */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8b949e]">
                    <Star className="h-3.5 w-3.5 text-[#d29922]" />
                    Star
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#f0f6fc]">
                    {formatCompactNumber(detail.stars)}
                  </div>
                  <div className="font-mono text-[10px] text-[#6e7681]">
                    {formatExactNumber(detail.stars)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8b949e]">
                    <GitFork className="h-3.5 w-3.5 text-[#8b949e]" />
                    Fork
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#f0f6fc]">
                    {formatCompactNumber(detail.forks)}
                  </div>
                  <div className="font-mono text-[10px] text-[#6e7681]">
                    {formatExactNumber(detail.forks)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8b949e]">
                    <Eye className="h-3.5 w-3.5 text-[#58a6ff]" />
                    Watch
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#f0f6fc]">
                    {formatCompactNumber(detail.watchers)}
                  </div>
                  <div className="text-[10px] text-[#6e7681]">
                    Issues: {formatCompactNumber(detail.openIssues)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-3">
                  <div className="flex items-center gap-1 text-[11px] text-[#8b949e]">
                    <Scale className="h-3.5 w-3.5 text-[#3fb950]" />
                    License
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold text-[#f0f6fc]">
                    {detail.license || "未标注"}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-[#6e7681]">
                    <Calendar className="h-2.5 w-2.5" />
                    {formatRelativeTime(detail.pushedAt)}
                  </div>
                </div>
              </div>

              {/* Topics */}
              {detail.topics.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {detail.topics.map((topic) => (
                    <Badge key={topic} variant="topic" className="text-[11px]">
                      {topic}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Star Growth Curve (30d) */}
              <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#f0f6fc]">
                    <TrendingUp className="h-4 w-4 text-[#f0883e]" />
                    Star 增长曲线（近 30 天）
                  </div>
                  <Badge
                    variant={
                      detail.starHistoryMode === "stargazers"
                        ? "default"
                        : "warning"
                    }
                    className="text-[10px]"
                  >
                    {detail.starHistoryMode === "stargazers"
                      ? "真实 Stargazers 记录"
                      : "基于周期新增推算"}
                  </Badge>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={detail.starHistory}
                      margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
                    >
                      <defs>
                        <linearGradient id="starCurveGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f0883e" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#f0883e" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: "#8b949e", fontSize: 10 }}
                        axisLine={{ stroke: "#30363d" }}
                        tickLine={false}
                        minTickGap={22}
                      />
                      <YAxis
                        tick={{ fill: "#8b949e", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={46}
                        tickFormatter={(v: number) => formatCompactNumber(v)}
                        domain={["dataMin", "dataMax"]}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#1c2128",
                          border: "1px solid #30363d",
                          borderRadius: "8px",
                          fontSize: "12px",
                          color: "#e6edf3",
                        }}
                        formatter={(value: number, name: string) => [
                          formatExactNumber(value),
                          name === "stars" ? "累计 Star" : "当日增量",
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="stars"
                        stroke="#f0883e"
                        strokeWidth={2}
                        fill="url(#starCurveGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#8b949e]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6e7681]" />
                  <span>{detail.starHistoryNote}</span>
                </p>
              </div>

              {/* Language breakdown */}
              <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
                <h3 className="mb-3 text-sm font-semibold text-[#f0f6fc]">
                  语言占比
                </h3>
                {detail.languages.length > 0 ? (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="h-40 w-full shrink-0 sm:w-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={detail.languages}
                            dataKey="percentage"
                            nameKey="language"
                            cx="50%"
                            cy="50%"
                            innerRadius={38}
                            outerRadius={62}
                            paddingAngle={2}
                            stroke="#161b22"
                            strokeWidth={2}
                          >
                            {detail.languages.map((entry) => (
                              <Cell key={entry.language} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "#1c2128",
                              border: "1px solid #30363d",
                              borderRadius: "8px",
                              fontSize: "12px",
                              color: "#e6edf3",
                            }}
                            formatter={(val: number) => [`${val}%`, "占比"]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="flex-1 space-y-2">
                      {/* GitHub-style stacked color bar */}
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#21262d]">
                        {detail.languages.map((lang) => (
                          <div
                            key={lang.language}
                            style={{
                              width: `${Math.max(lang.percentage, 0.8)}%`,
                              backgroundColor: lang.color,
                            }}
                            title={`${lang.language} ${lang.percentage}%`}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                        {detail.languages.map((lang) => (
                          <div
                            key={lang.language}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="flex min-w-0 items-center gap-1.5 text-[#c9d1d9]">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: lang.color }}
                              />
                              <span className="truncate">{lang.language}</span>
                            </span>
                            <span className="font-mono text-[11px] text-[#8b949e]">
                              {lang.percentage}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#6e7681]">
                    {detail.language
                      ? `主语言：${detail.language}（未返回详细字节分布）`
                      : "未检测到代码语言信息"}
                  </p>
                )}
              </div>

              {/* README rendered safely */}
              <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-4">
                <div className="mb-3 flex items-center gap-2 border-b border-[#21262d] pb-2.5">
                  <BookOpen className="h-4 w-4 text-[#3fb950]" />
                  <h3 className="text-sm font-semibold text-[#f0f6fc]">
                    README.md
                  </h3>
                </div>

                {detail.readme ? (
                  <div className="gh-markdown">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeSanitize]}
                      components={{
                        a: ({ href, children, ...props }) => (
                          <a
                            {...props}
                            href={resolveReadmeUrl(
                              href,
                              detail.owner,
                              detail.name,
                              branch,
                              false
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {children}
                          </a>
                        ),
                        img: ({ src, alt, ...props }) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            {...props}
                            src={resolveReadmeUrl(
                              typeof src === "string" ? src : undefined,
                              detail.owner,
                              detail.name,
                              branch,
                              true
                            )}
                            alt={alt ?? ""}
                            loading="lazy"
                          />
                        ),
                      }}
                    >
                      {detail.readme}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="py-6 text-center text-xs text-[#8b949e]">
                    {detail.readmeError || "暂无 README 内容"}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
