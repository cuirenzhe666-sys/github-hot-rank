"use client";

import { ExternalLink, GitCompareArrows } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatCompactNumber,
  formatExactNumber,
  formatRelativeTime,
  getDeltaSourceLabel,
  getPeriodLabel,
} from "@/lib/utils";
import type { Period, TrendingRepo } from "@/types/repo";

interface CompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repos: TrendingRepo[];
  period: Period;
}

const COMPARE_COLORS = ["#2ea043", "#f0883e", "#58a6ff"];

export function CompareModal({
  open,
  onOpenChange,
  repos,
  period,
}: CompareModalProps) {
  const periodLabel = getPeriodLabel(period);

  const radarData = [
    {
      metric: "新增增速",
      ...Object.fromEntries(
        repos.map((r) => [r.name, Math.round(r.scoreBreakdown.deltaNorm * 100)])
      ),
    },
    {
      metric: "总Star规模",
      ...Object.fromEntries(
        repos.map((r) => [r.name, Math.round(r.scoreBreakdown.logStarsNorm * 100)])
      ),
    },
    {
      metric: "Fork活跃度",
      ...Object.fromEntries(
        repos.map((r) => [r.name, Math.round(r.scoreBreakdown.forkRatioNorm * 100)])
      ),
    },
    {
      metric: "推送新鲜度",
      ...Object.fromEntries(
        repos.map((r) => [r.name, Math.round(r.scoreBreakdown.freshnessNorm * 100)])
      ),
    },
    {
      metric: "综合热度",
      ...Object.fromEntries(repos.map((r) => [r.name, Math.round(r.hotScore)])),
    },
  ];

  const barData = [
    {
      label: "总 Star",
      ...Object.fromEntries(repos.map((r) => [r.name, r.stars])),
    },
    {
      label: "Fork",
      ...Object.fromEntries(repos.map((r) => [r.name, r.forks])),
    },
    {
      label: `${periodLabel}新增`,
      ...Object.fromEntries(repos.map((r) => [r.name, r.periodStars])),
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-[#3fb950]" />
            项目横向对比（{repos.length} 个）
          </DialogTitle>
          <DialogDescription>
            从热度四维归一化评分、Star/Fork 规模与周期增量横向评估开源项目表现。
          </DialogDescription>
        </DialogHeader>

        {repos.length >= 2 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Radar chart */}
              <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-3">
                <h4 className="mb-2 text-xs font-semibold text-[#c9d1d9]">
                  Hot Score 维度雷达图（0-100）
                </h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} outerRadius="68%">
                      <PolarGrid stroke="#30363d" />
                      <PolarAngleAxis
                        dataKey="metric"
                        tick={{ fill: "#8b949e", fontSize: 11 }}
                      />
                      <PolarRadiusAxis
                        angle={90}
                        domain={[0, 100]}
                        tick={false}
                        axisLine={false}
                      />
                      {repos.map((repo, idx) => (
                        <Radar
                          key={repo.fullName}
                          name={repo.name}
                          dataKey={repo.name}
                          stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                          fill={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                      ))}
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#1c2128",
                          border: "1px solid #30363d",
                          borderRadius: "8px",
                          fontSize: "12px",
                          color: "#e6edf3",
                        }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Scale Bar Chart */}
              <div className="rounded-xl border border-[#30363d] bg-[#0d1117] p-3">
                <h4 className="mb-2 text-xs font-semibold text-[#c9d1d9]">
                  核心指标绝对值对比
                </h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barData} margin={{ left: 0, right: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#8b949e", fontSize: 11 }}
                        axisLine={{ stroke: "#30363d" }}
                      />
                      <YAxis
                        tick={{ fill: "#8b949e", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => formatCompactNumber(v)}
                        width={46}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#1c2128",
                          border: "1px solid #30363d",
                          borderRadius: "8px",
                          fontSize: "12px",
                          color: "#e6edf3",
                        }}
                        formatter={(value: number) => formatExactNumber(value)}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      {repos.map((repo, idx) => (
                        <Bar
                          key={repo.fullName}
                          dataKey={repo.name}
                          fill={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                          radius={[4, 4, 0, 0]}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Comparison Table */}
            <div className="overflow-x-auto rounded-xl border border-[#30363d]">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#30363d] bg-[#0d1117]">
                    <th className="p-3 font-medium text-[#8b949e]">维度</th>
                    {repos.map((repo, idx) => (
                      <th key={repo.fullName} className="p-3">
                        <a
                          href={repo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold hover:underline"
                          style={{
                            color: COMPARE_COLORS[idx % COMPARE_COLORS.length],
                          }}
                        >
                          {repo.fullName}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#21262d]">
                  <tr>
                    <td className="p-3 text-[#8b949e]">Hot Score</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 font-mono font-bold text-[#ffa657]">
                        {r.hotScore.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-[#8b949e]">总 Star</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 font-mono text-[#e6edf3]">
                        {formatCompactNumber(r.stars)} ({formatExactNumber(r.stars)})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-[#8b949e]">Fork（占比）</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 font-mono text-[#e6edf3]">
                        {formatCompactNumber(r.forks)} ({(r.scoreBreakdown.forkRatioRaw * 100).toFixed(1)}%)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-[#8b949e]">{periodLabel}新增 Star</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 font-mono text-[#3fb950]">
                        +{formatExactNumber(r.periodStars)}{" "}
                        <span className="text-[10px] text-[#8b949e]">
                          ({getDeltaSourceLabel(r.deltaSource)})
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-[#8b949e]">主语言</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 text-[#e6edf3]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: r.languageColor }}
                          />
                          {r.language || "未知"}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-[#8b949e]">License</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 text-[#c9d1d9]">
                        {r.license || "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 text-[#8b949e]">最近更新</td>
                    {repos.map((r) => (
                      <td key={r.fullName} className="p-3 text-[#c9d1d9]">
                        {formatRelativeTime(r.pushedAt)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
