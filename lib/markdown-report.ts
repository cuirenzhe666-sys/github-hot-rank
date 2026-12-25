import type { Period, TrendingRepo } from "@/types/repo";
import {
  formatCompactNumber,
  getDeltaSourceLabel,
  getPeriodLabel,
} from "@/lib/utils";

export function generateMarkdownReport(
  repos: TrendingRepo[],
  period: Period,
  options: { topN?: number; generatedAt?: string; isFiltered?: boolean } = {}
): string {
  const topN = options.topN ?? 10;
  const list = repos.slice(0, topN);
  const label = getPeriodLabel(period);
  const dateStr = (options.generatedAt ? new Date(options.generatedAt) : new Date()).toLocaleDateString(
    "zh-CN",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  );
  const totalDelta = list.reduce((sum, r) => sum + r.periodStars, 0);

  const lines: string[] = [
    `# GitHub 热门项目${label}榜（${dateStr}）`,
    "",
    `> 共收录 **${list.length}** 个热门项目${options.isFiltered ? "（已应用筛选条件）" : ""}，周期新增 Star 合计 **+${formatCompactNumber(totalDelta)}**。`,
    "",
    `| 排名 | 项目 | 语言 | 总 Star | ${label}新增 | Hot Score | 来源 |`,
    `| :---: | :--- | :---: | :---: | :---: | :---: | :---: |`,
  ];

  list.forEach((repo, idx) => {
    const safeDesc = repo.fullName.replace(/\|/g, "\\|");
    const lang = repo.language ?? "其他";
    lines.push(
      `| #${idx + 1} | [${safeDesc}](${repo.url}) | ${lang} | ${formatCompactNumber(repo.stars)} | +${formatCompactNumber(repo.periodStars)} | **${repo.hotScore.toFixed(1)}** | ${getDeltaSourceLabel(repo.deltaSource)} |`
    );
  });

  lines.push("", "## 项目简介", "");
  list.forEach((repo, idx) => {
    const desc = (repo.description || "暂无简介").replace(/\r?\n/g, " ");
    const comment = repo.aiComment ? `\n  - 💡 点评：${repo.aiComment}` : "";
    lines.push(`${idx + 1}. **[${repo.fullName}](${repo.url})**（+${formatCompactNumber(repo.periodStars)} Stars）：${desc}${comment}`);
  });

  lines.push(
    "",
    "---",
    "*评分公式：Hot Score = 周期新增 Star 归一 × 0.6 + log(总 Star) 归一 × 0.2 + Fork/Star 比 × 0.1 + 最近推送新鲜度 × 0.1*"
  );

  return lines.join("\n");
}
