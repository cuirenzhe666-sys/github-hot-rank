import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { DeltaSource, Period } from "@/types/repo";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num)) return "0";
  const abs = Math.abs(num);
  if (abs >= 10000) {
    const val = num / 10000;
    return `${val >= 100 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, "")}万`;
  }
  if (abs >= 1000) {
    const val = num / 1000;
    return `${val.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return Math.round(num).toString();
}

export function formatExactNumber(num: number): string {
  return Math.round(num).toLocaleString("zh-CN");
}

export function formatRelativeTime(isoString: string | null): string {
  if (!isoString) return "近期活跃";
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return "近期活跃";
  const diffMs = Date.now() - ts;
  if (diffMs < 0) return "刚刚";
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} 个月前`;
  return `${Math.floor(months / 12)} 年前`;
}

export function formatCacheAgeMinutes(isoString: string | null): number {
  if (!isoString) return 0;
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.round((Date.now() - ts) / 60000));
}

export function formatClockTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "--:--";
  return date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function getPeriodLabel(period: Period): string {
  switch (period) {
    case "daily":
      return "今日";
    case "weekly":
      return "本周";
    case "monthly":
      return "本月";
  }
}

export function getDeltaSourceLabel(source: DeltaSource): string {
  switch (source) {
    case "trending":
      return "Trending 实时";
    case "weekly_estimate":
      return "近7天÷7估算";
    case "created_velocity":
      return "新项目增速估算";
    case "active_estimate":
      return "活跃度估算";
  }
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Rust: "#dea584",
  Go: "#00ADD8",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Zig: "#ec915c",
  Lua: "#000080",
  R: "#198CE7",
  Scala: "#c22d40",
  Elixir: "#6e4a7e",
  Haskell: "#5e5086",
  "Jupyter Notebook": "#DA5B0B",
  Dockerfile: "#384d54",
  Markdown: "#083fa1",
  MDX: "#fcb32c",
  SQL: "#e38c00",
  SCSS: "#c6538c",
  Astro: "#ff5a03",
  Nix: "#7e7eff",
  Solidity: "#AA6746",
  "Objective-C": "#438eff",
  PowerShell: "#012456",
  Perl: "#0298c3",
  OCaml: "#ef7a08",
  Clojure: "#db5855",
  Julia: "#a270ba",
  Assembly: "#6E4C13",
  CUDA: "#3A4E3A",
  Unknown: "#8b949e",
};

export function getLanguageColor(language: string | null | undefined, explicitColor?: string | null): string {
  if (explicitColor && /^#[0-9a-fA-F]{3,8}$/.test(explicitColor.trim())) {
    return explicitColor.trim();
  }
  if (!language) return "#8b949e";
  return LANGUAGE_COLORS[language] ?? "#8b949e";
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function resolveReadmeUrl(
  href: string | undefined,
  owner: string,
  repo: string,
  branch: string,
  isImage: boolean
): string {
  if (!href) return "";
  const trimmed = href.trim();
  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }
  const clean = trimmed.replace(/^\.?\//, "").replace(/^\/+/, "");
  if (isImage) {
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${clean}`;
  }
  return `https://github.com/${owner}/${repo}/blob/${branch}/${clean}`;
}
