import * as cheerio from "cheerio";
import type {
  DeltaSource,
  LanguageDistributionItem,
  Period,
  RateLimitInfo,
  RepoDetailResponse,
  RepoLanguageShare,
  RepoOrigin,
  StarHistoryPoint,
  TrendingRepo,
  TrendingResponse,
} from "@/types/repo";
import {
  REPO_DETAIL_TTL_MS,
  REFRESH_COOLDOWN_MS,
  TRENDING_TTL_MS,
  dedupeInFlight,
  getCacheEntry,
  getRemainingCooldownSeconds,
  setCacheEntry,
} from "@/lib/cache";
import { scoreAndRankRepos } from "@/lib/hot-score";
import { generateTopComments, isLlmConfigured } from "@/lib/llm";
import { getLanguageColor } from "@/lib/utils";

const USER_AGENT = "GitHub-Hot-Rank-CN/1.0 (https://github.com/trending)";
const FETCH_TIMEOUT_MS = 10000;
const MAX_TOP_REPOS = 50;

export class GitHubApiError extends Error {
  status: number;
  rateLimit: RateLimitInfo | null;

  constructor(message: string, status: number, rateLimit: RateLimitInfo | null = null) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.rateLimit = rateLimit;
  }
}

interface RawSearchRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string; avatar_url?: string };
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count?: number;
  topics?: string[];
  license?: { spdx_id?: string | null; name?: string | null } | null;
  pushed_at: string | null;
  created_at: string | null;
}

interface ParsedTrendingRow {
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
}

function getGitHubHeaders(accept = "application/vnd.github+json"): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    "User-Agent": USER_AGENT,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function extractRateLimit(headers: Headers): RateLimitInfo | null {
  const rem = headers.get("x-ratelimit-remaining");
  const lim = headers.get("x-ratelimit-limit");
  const reset = headers.get("x-ratelimit-reset");
  if (rem === null && lim === null && reset === null) return null;
  return {
    remaining: rem !== null ? Number.parseInt(rem, 10) : null,
    limit: lim !== null ? Number.parseInt(lim, 10) : null,
    resetAt: reset !== null ? new Date(Number.parseInt(reset, 10) * 1000).toISOString() : null,
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

function parseIntLoose(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  return digits ? Number.parseInt(digits, 10) : 0;
}

function getIsoDateDaysAgo(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86400000);
  return d.toISOString().slice(0, 10);
}

async function fetchTrendingHtml(period: Period): Promise<ParsedTrendingRow[]> {
  const url = `https://github.com/trending?since=${period}`;
  const res = await fetchWithTimeout(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!res.ok) {
    throw new GitHubApiError(`GitHub Trending 页面请求失败（HTTP ${res.status}）`, res.status);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const rows: ParsedTrendingRow[] = [];

  $("article.Box-row").each((_, el) => {
    const article = $(el);
    const href = article.find("h2 a").first().attr("href")?.trim();
    if (!href || !href.startsWith("/")) return;
    const parts = href.replace(/^\/+/, "").split("/").filter(Boolean);
    if (parts.length < 2) return;
    const owner = parts[0];
    const name = parts[1];
    const fullName = `${owner}/${name}`;

    const description = article.find("p").first().text().replace(/\s+/g, " ").trim() || null;
    const langText = article.find('span[itemprop="programmingLanguage"]').first().text().trim() || null;
    const colorStyle = article.find("span.repo-language-color").first().attr("style") ?? "";
    const colorMatch = colorStyle.match(/background-color:\s*(#[0-9a-fA-F]{3,8})/);
    const languageColor = getLanguageColor(langText, colorMatch?.[1]);

    const starsText = article.find(`a[href="/${fullName}/stargazers"]`).first().text().trim()
      || article.find('a[href$="/stargazers"]').first().text().trim();
    const forksText = article.find(`a[href="/${fullName}/forks"]`).first().text().trim()
      || article.find('a[href$="/forks"]').first().text().trim();

    const rowText = article.find("div.f6").first().text().replace(/\s+/g, " ");
    const deltaMatch = rowText.match(/([\d,]+)\s+stars?\s+(?:today|this week|this month)/i);
    const periodStars = deltaMatch ? parseIntLoose(deltaMatch[1]) : 0;

    rows.push({
      owner,
      name,
      fullName,
      url: `https://github.com/${fullName}`,
      description,
      language: langText,
      languageColor,
      stars: parseIntLoose(starsText),
      forks: parseIntLoose(forksText),
      periodStars,
    });
  });

  if (rows.length === 0) {
    throw new GitHubApiError("未能从 GitHub Trending HTML 解析到项目（页面结构可能已变更）", 502);
  }

  return rows;
}

async function fetchSearchRepositories(query: string, perPage = 50): Promise<{
  items: RawSearchRepo[];
  rateLimit: RateLimitInfo | null;
}> {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
    query
  )}&sort=stars&order=desc&per_page=${perPage}`;
  const res = await fetchWithTimeout(url, {
    headers: getGitHubHeaders(),
  });
  const rateLimit = extractRateLimit(res.headers);

  if (res.status === 403 || res.status === 429) {
    throw new GitHubApiError(
      "GitHub API 触发限流（未登录搜索限额 10 次/分钟、核心 API 60 次/小时）",
      res.status,
      rateLimit
    );
  }
  if (!res.ok) {
    throw new GitHubApiError(`GitHub Search API 请求失败（HTTP ${res.status}）`, res.status, rateLimit);
  }

  const json = (await res.json()) as { items?: RawSearchRepo[] };
  return {
    items: Array.isArray(json.items) ? json.items : [],
    rateLimit,
  };
}

function estimatePeriodStars(
  repo: { stars: number; createdAt: string | null; pushedAt: string | null; forks: number },
  period: Period,
  origin: RepoOrigin,
  nowMs: number
): { value: number; source: DeltaSource } {
  const periodDays = period === "daily" ? 1 : period === "weekly" ? 7 : 30;
  const createdMs = repo.createdAt ? Date.parse(repo.createdAt) : Number.NaN;
  const ageDays = Number.isNaN(createdMs) ? 30 : Math.max(0.5, (nowMs - createdMs) / 86400000);

  if (origin === "new" || ageDays <= 14) {
    // 基于新项目创建至今增速折算（满 7 天近似近 7 天 ÷ 7）
    const denom = Math.min(Math.max(ageDays, 1), 7);
    const dailyRate = repo.stars / denom;
    if (period === "daily") {
      return {
        value: Math.max(1, Math.round(dailyRate)),
        source: ageDays >= 7 ? "weekly_estimate" : "created_velocity",
      };
    }
    if (period === "weekly") {
      return {
        value: Math.min(repo.stars, Math.max(1, Math.round(dailyRate * 7))),
        source: "created_velocity",
      };
    }
    return {
      value: Math.min(repo.stars, Math.max(1, Math.round(dailyRate * Math.min(ageDays, 30)))),
      source: "created_velocity",
    };
  }

  // 活跃老项目：按对数活跃速率温和估算，明确标记为 active_estimate
  const dailyBase = Math.max(1, Math.round(Math.pow(Math.max(repo.stars, 100), 0.42) * 0.45));
  const value = Math.min(repo.stars, Math.round(dailyBase * periodDays));
  return {
    value,
    source: period === "daily" ? "weekly_estimate" : "active_estimate",
  };
}

function buildLanguageDistribution(repos: TrendingRepo[]): LanguageDistributionItem[] {
  const counts = new Map<string, { count: number; color: string }>();
  for (const r of repos) {
    const lang = r.language ?? "Other";
    const existing = counts.get(lang);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(lang, { count: 1, color: r.languageColor || getLanguageColor(lang) });
    }
  }
  const total = Math.max(repos.length, 1);
  return Array.from(counts.entries())
    .map(([language, info]) => ({
      language,
      color: info.color,
      count: info.count,
      percentage: Math.round((info.count / total) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));
}

function pickBestRateLimit(a: RateLimitInfo | null, b: RateLimitInfo | null): RateLimitInfo | null {
  if (!a) return b;
  if (!b) return a;
  if (a.remaining !== null && b.remaining !== null) {
    return a.remaining <= b.remaining ? a : b;
  }
  return a;
}

export async function getTrendingData(
  period: Period,
  options: { forceRefresh?: boolean } = {}
): Promise<TrendingResponse> {
  const cacheKey = `trending_${period}`;
  const { entry: existingCache, isFresh } = getCacheEntry<TrendingResponse>(cacheKey);

  // Normal request within 10-min server cache TTL
  if (!options.forceRefresh && isFresh && existingCache) {
    return {
      ...existingCache.data,
      meta: {
        ...existingCache.data.meta,
        refreshCooldownSeconds: getRemainingCooldownSeconds(
          existingCache.cachedAtMs,
          REFRESH_COOLDOWN_MS
        ),
      },
    };
  }

  // Manual refresh enforces 5-minute cache cooldown to protect unauthenticated quota
  if (options.forceRefresh && existingCache) {
    const cooldown = getRemainingCooldownSeconds(existingCache.cachedAtMs, REFRESH_COOLDOWN_MS);
    if (cooldown > 0) {
      return {
        ...existingCache.data,
        meta: {
          ...existingCache.data.meta,
          refreshCooldownSeconds: cooldown,
        },
      };
    }
  }

  return dedupeInFlight(cacheKey, async () => {
    const nowMs = Date.now();
    const newRepoDate = getIsoDateDaysAgo(period === "monthly" ? 30 : 7);
    const activeDate = getIsoDateDaysAgo(1);
    const newQuery = `created:>${newRepoDate} stars:>50`;
    const activeQuery = `pushed:>${activeDate} stars:>1000`;

    const [trendingRes, newSearchRes, activeSearchRes] = await Promise.allSettled([
      fetchTrendingHtml(period),
      fetchSearchRepositories(newQuery, 50),
      fetchSearchRepositories(activeQuery, 50),
    ]);

    const trendingSuccess = trendingRes.status === "fulfilled";
    const trendingRows = trendingSuccess ? trendingRes.value : [];

    const newSuccess = newSearchRes.status === "fulfilled";
    const activeSuccess = activeSearchRes.status === "fulfilled";
    const searchSuccess = newSuccess || activeSuccess;

    let rateLimit: RateLimitInfo | null = null;
    if (newSuccess) rateLimit = pickBestRateLimit(rateLimit, newSearchRes.value.rateLimit);
    if (activeSuccess) rateLimit = pickBestRateLimit(rateLimit, activeSearchRes.value.rateLimit);

    let searchError: string | null = null;
    let isRateLimited = false;
    for (const r of [newSearchRes, activeSearchRes]) {
      if (r.status === "rejected") {
        const err = r.reason;
        if (err instanceof GitHubApiError) {
          searchError = err.message;
          rateLimit = pickBestRateLimit(rateLimit, err.rateLimit);
          if (err.status === 403 || err.status === 429) {
            isRateLimited = true;
          }
        } else {
          searchError = err instanceof Error ? err.message : "GitHub 搜索接口异常";
        }
      }
    }

    // If hit rate limit or total failure and stale cache exists, serve stale cache immediately!
    if ((isRateLimited || (!trendingSuccess && !searchSuccess)) && existingCache) {
      const reason = isRateLimited
        ? "GitHub API 触发限流，已自动展示缓存数据"
        : "实时数据源暂时不可用，已自动展示缓存数据";
      return {
        ...existingCache.data,
        meta: {
          ...existingCache.data.meta,
          stale: true,
          staleReason: reason,
          rateLimit: rateLimit ?? existingCache.data.meta.rateLimit,
          refreshCooldownSeconds: 0,
        },
      };
    }

    // If both sources failed with no cache, fail honestly (never fabricate fake data!)
    if (!trendingSuccess && !searchSuccess) {
      const status = isRateLimited ? 429 : 503;
      throw new GitHubApiError(
        searchError || "无法连接 GitHub 数据源，请检查网络或稍后重试",
        status,
        rateLimit
      );
    }

    interface MergedCandidate {
      id: string;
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
      origins: Set<RepoOrigin>;
      topics: string[];
      license: string | null;
      pushedAt: string | null;
      createdAt: string | null;
      avatarUrl: string | null;
      openIssues: number | null;
    }

    const map = new Map<string, MergedCandidate>();

    const upsertFromSearch = (item: RawSearchRepo, origin: RepoOrigin) => {
      const key = item.full_name.toLowerCase();
      const existing = map.get(key);
      const licenseName =
        item.license?.spdx_id && item.license.spdx_id !== "NOASSERTION"
          ? item.license.spdx_id
          : item.license?.name ?? null;

      if (existing) {
        existing.origins.add(origin);
        existing.stars = Math.max(existing.stars, item.stargazers_count);
        existing.forks = Math.max(existing.forks, item.forks_count);
        if (!existing.description && item.description) existing.description = item.description;
        if (!existing.language && item.language) {
          existing.language = item.language;
          existing.languageColor = getLanguageColor(item.language);
        }
        if (existing.topics.length === 0 && item.topics?.length) {
          existing.topics = item.topics.slice(0, 6);
        }
        if (!existing.license && licenseName) existing.license = licenseName;
        if (!existing.pushedAt && item.pushed_at) existing.pushedAt = item.pushed_at;
        if (!existing.createdAt && item.created_at) existing.createdAt = item.created_at;
        if (!existing.avatarUrl && item.owner.avatar_url) existing.avatarUrl = item.owner.avatar_url;
        if (existing.openIssues === null && typeof item.open_issues_count === "number") {
          existing.openIssues = item.open_issues_count;
        }
        return;
      }

      const estimate = estimatePeriodStars(
        {
          stars: item.stargazers_count,
          forks: item.forks_count,
          createdAt: item.created_at,
          pushedAt: item.pushed_at,
        },
        period,
        origin,
        nowMs
      );

      map.set(key, {
        id: key,
        owner: item.owner.login,
        name: item.name,
        fullName: item.full_name,
        url: item.html_url,
        description: item.description,
        language: item.language,
        languageColor: getLanguageColor(item.language),
        stars: item.stargazers_count,
        forks: item.forks_count,
        periodStars: estimate.value,
        deltaSource: estimate.source,
        origins: new Set([origin]),
        topics: (item.topics ?? []).slice(0, 6),
        license: licenseName,
        pushedAt: item.pushed_at,
        createdAt: item.created_at,
        avatarUrl: item.owner.avatar_url ?? `https://github.com/${item.owner.login}.png?size=64`,
        openIssues: typeof item.open_issues_count === "number" ? item.open_issues_count : null,
      });
    };

    if (newSuccess) {
      for (const item of newSearchRes.value.items) {
        upsertFromSearch(item, "new");
      }
    }
    if (activeSuccess) {
      for (const item of activeSearchRes.value.items) {
        upsertFromSearch(item, "active");
      }
    }

    // Merge real GitHub Trending rows with highest priority for periodStars
    for (const row of trendingRows) {
      const key = row.fullName.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.origins.add("trending");
        existing.stars = Math.max(existing.stars, row.stars);
        existing.forks = Math.max(existing.forks, row.forks);
        if (row.periodStars > 0) {
          existing.periodStars = row.periodStars;
          existing.deltaSource = "trending";
        }
        if (row.description) existing.description = row.description;
        if (row.language) {
          existing.language = row.language;
          existing.languageColor = row.languageColor;
        }
      } else {
        map.set(key, {
          id: key,
          owner: row.owner,
          name: row.name,
          fullName: row.fullName,
          url: row.url,
          description: row.description,
          language: row.language,
          languageColor: row.languageColor,
          stars: row.stars,
          forks: row.forks,
          periodStars: row.periodStars,
          deltaSource: row.periodStars > 0 ? "trending" : "active_estimate",
          origins: new Set(["trending"]),
          topics: [],
          license: null,
          pushedAt: null,
          createdAt: null,
          avatarUrl: `https://github.com/${row.owner}.png?size=64`,
          openIssues: null,
        });
      }
    }

    const candidates = Array.from(map.values()).map((item) => ({
      ...item,
      origins: Array.from(item.origins),
    }));

    const ranked = scoreAndRankRepos(candidates, nowMs).slice(0, MAX_TOP_REPOS);

    // Optional LLM one-liner comments for Top 20 when OPENAI_API_KEY is configured
    const llmEnabled = isLlmConfigured();
    let repos: TrendingRepo[] = ranked.map((r) => ({
      ...r,
      aiComment: null,
    }));

    if (llmEnabled) {
      const commentMap = await generateTopComments(repos);
      if (commentMap.size > 0) {
        repos = repos.map((r) => ({
          ...r,
          aiComment: commentMap.get(r.fullName.toLowerCase()) ?? null,
        }));
      }
    }

    const allLanguages = buildLanguageDistribution(repos);
    const totalPeriodStars = repos.reduce((sum, r) => sum + r.periodStars, 0);

    const payload: TrendingResponse = {
      repos,
      meta: {
        period,
        cachedAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + TRENDING_TTL_MS).toISOString(),
        stale: false,
        staleReason: !trendingSuccess
          ? "Trending 实时页面解析失败，当前新增 Star 已降级为近 7 天增速估算"
          : !searchSuccess
            ? `GitHub Search API 暂时受限，当前仅展示 Trending 实时数据（${searchError ?? "请求失败"}）`
            : null,
        trendingSuccess,
        trendingFallback: !trendingSuccess,
        searchSuccess,
        searchError,
        totalCount: repos.length,
        totalPeriodStars,
        languageTop5: allLanguages.slice(0, 5),
        allLanguages,
        rateLimit,
        llmEnabled,
        refreshCooldownSeconds: Math.ceil(REFRESH_COOLDOWN_MS / 1000),
      },
    };

    const entry = setCacheEntry(cacheKey, payload, TRENDING_TTL_MS);
    payload.meta.cachedAt = entry.cachedAt;
    payload.meta.expiresAt = entry.expiresAt;
    return payload;
  });
}

function buildEstimatedStarHistory(
  totalStars: number,
  periodStarsHint: number,
  periodHint: Period,
  createdAt: string
): StarHistoryPoint[] {
  const days = 30;
  const now = new Date();
  const createdMs = Date.parse(createdAt);
  const ageDays = Number.isNaN(createdMs) ? 365 : Math.max(1, (now.getTime() - createdMs) / 86400000);

  let estimated30dDelta: number;
  if (periodStarsHint > 0) {
    if (periodHint === "monthly") estimated30dDelta = periodStarsHint;
    else if (periodHint === "weekly") estimated30dDelta = Math.round(periodStarsHint * 3.1);
    else estimated30dDelta = Math.round(periodStarsHint * 12);
  } else {
    estimated30dDelta = Math.round(Math.min(totalStars * 0.15, Math.max(30, totalStars / Math.max(ageDays / 30, 1))));
  }

  estimated30dDelta = Math.min(totalStars, Math.max(1, estimated30dDelta));
  const startStars = Math.max(0, totalStars - estimated30dDelta);

  // Smooth exponential momentum curve anchored strictly at startStars -> totalStars
  const points: StarHistoryPoint[] = [];
  let prev = startStars;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const label = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
    const progress = (days - 1 - i) / (days - 1);
    // Gentle accelerating curve (no random jitter so it's deterministic and honest)
    const eased = Math.pow(progress, 1.35);
    const stars = i === 0 ? totalStars : Math.round(startStars + estimated30dDelta * eased);
    const dailyDelta = Math.max(0, stars - prev);
    prev = stars;
    points.push({ date: label, stars, dailyDelta });
  }
  return points;
}

function buildStargazerHistory(
  timestamps: string[],
  totalStars: number
): StarHistoryPoint[] | null {
  if (timestamps.length < 10) return null;
  const parsed = timestamps
    .map((t) => Date.parse(t))
    .filter((n) => !Number.isNaN(n))
    .sort((a, b) => a - b);
  if (parsed.length < 10) return null;

  const sampleStart = totalStars - parsed.length;
  const byDay = new Map<string, number>();
  for (const ms of parsed) {
    const d = new Date(ms);
    const key = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }

  let running = Math.max(0, sampleStart);
  const points: StarHistoryPoint[] = [];
  for (const [date, count] of byDay.entries()) {
    running += count;
    points.push({ date, stars: running, dailyDelta: count });
  }
  if (points.length > 0) {
    points[points.length - 1].stars = totalStars;
  }
  return points.length >= 2 ? points : null;
}

const VALID_SEGMENT = /^[A-Za-z0-9_.-]{1,100}$/;

export async function getRepoDetail(
  owner: string,
  repo: string,
  hint: { periodStars?: number; period?: Period } = {}
): Promise<RepoDetailResponse> {
  if (!VALID_SEGMENT.test(owner) || !VALID_SEGMENT.test(repo)) {
    throw new GitHubApiError("非法的仓库名称参数", 400);
  }

  const fullNameKey = `${owner}/${repo}`.toLowerCase();
  const cacheKey = `repo_${fullNameKey}`;
  const { entry: existingCache, isFresh } = getCacheEntry<RepoDetailResponse>(cacheKey);

  if (isFresh && existingCache) {
    return existingCache.data;
  }

  return dedupeInFlight(cacheKey, async () => {
    const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

    const [repoRes, langRes, readmeRes] = await Promise.allSettled([
      fetchWithTimeout(base, { headers: getGitHubHeaders() }),
      fetchWithTimeout(`${base}/languages`, { headers: getGitHubHeaders() }),
      fetchWithTimeout(`${base}/readme`, {
        headers: getGitHubHeaders("application/vnd.github.raw"),
      }),
    ]);

    if (repoRes.status === "rejected" || !repoRes.value.ok) {
      const status = repoRes.status === "fulfilled" ? repoRes.value.status : 503;
      const rateLimit =
        repoRes.status === "fulfilled" ? extractRateLimit(repoRes.value.headers) : null;
      if (existingCache) {
        return {
          ...existingCache.data,
          stale: true,
          rateLimit,
        };
      }
      if (status === 403 || status === 429) {
        throw new GitHubApiError(
          "GitHub API 触发限流，暂时无法加载仓库详情（可在 .env.local 配置 GITHUB_TOKEN 提升至 5000 次/小时）",
          status,
          rateLimit
        );
      }
      if (status === 404) {
        throw new GitHubApiError(`未找到仓库 ${owner}/${repo}`, 404, rateLimit);
      }
      throw new GitHubApiError(`获取仓库详情失败（HTTP ${status}）`, status, rateLimit);
    }

    const rateLimit = extractRateLimit(repoRes.value.headers);
    const repoJson = (await repoRes.value.json()) as {
      full_name: string;
      name: string;
      owner: { login: string; avatar_url?: string };
      html_url: string;
      homepage?: string | null;
      description: string | null;
      language: string | null;
      stargazers_count: number;
      forks_count: number;
      subscribers_count?: number;
      watchers_count?: number;
      open_issues_count: number;
      default_branch: string;
      license?: { spdx_id?: string | null; name?: string | null } | null;
      topics?: string[];
      created_at: string;
      updated_at: string;
      pushed_at: string;
    };

    let languages: RepoLanguageShare[] = [];
    if (langRes.status === "fulfilled" && langRes.value.ok) {
      const langJson = (await langRes.value.json()) as Record<string, number>;
      const totalBytes = Object.values(langJson).reduce((a, b) => a + b, 0);
      if (totalBytes > 0) {
        languages = Object.entries(langJson)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([lang, bytes]) => ({
            language: lang,
            bytes,
            percentage: Math.round((bytes / totalBytes) * 1000) / 10,
            color: getLanguageColor(lang),
          }));
      }
    }

    let readme: string | null = null;
    let readmeError: string | null = null;
    if (readmeRes.status === "fulfilled") {
      if (readmeRes.value.ok) {
        const text = await readmeRes.value.text();
        // Guard against massive READMEs slowing rendering
        readme = text.length > 60000 ? `${text.slice(0, 60000)}\n\n---\n*README 较长，已截断前 60,000 字符。请前往 GitHub 查看完整内容。*` : text;
      } else if (readmeRes.value.status === 404) {
        readmeError = "该仓库暂无 README 文件";
      } else {
        readmeError = `README 加载失败（HTTP ${readmeRes.value.status}）`;
      }
    } else {
      readmeError = "README 请求超时或网络异常";
    }

    // Try real recent stargazers ONLY when stars <= 40,000 (GitHub API 400-page limit) and quota allows
    let starHistory: StarHistoryPoint[] | null = null;
    let starHistoryMode: "stargazers" | "estimated" = "estimated";
    let starHistoryNote =
      "GitHub REST API 不直接提供每日历史 Star 快照；本曲线基于当前总 Star 与周期新增速率进行平滑推算，仅供参考。";

    const remaining = rateLimit?.remaining ?? 0;
    if (repoJson.stargazers_count > 10 && repoJson.stargazers_count <= 40000 && remaining > 12) {
      const lastPage = Math.max(1, Math.ceil(repoJson.stargazers_count / 100));
      try {
        const sgRes = await fetchWithTimeout(
          `${base}/stargazers?per_page=100&page=${lastPage}`,
          { headers: getGitHubHeaders("application/vnd.github.star+json") },
          6000
        );
        if (sgRes.ok) {
          const sgJson = (await sgRes.json()) as Array<{ starred_at?: string }>;
          const timestamps = sgJson.map((s) => s.starred_at ?? "").filter(Boolean);
          const realHistory = buildStargazerHistory(timestamps, repoJson.stargazers_count);
          if (realHistory) {
            starHistory = realHistory;
            starHistoryMode = "stargazers";
            starHistoryNote = `基于 GitHub Stargazers API 最近 ${timestamps.length} 条真实 Star 时间戳绘制。`;
          }
        }
      } catch {
        // Fallback to estimated curve
      }
    }

    if (!starHistory) {
      starHistory = buildEstimatedStarHistory(
        repoJson.stargazers_count,
        hint.periodStars ?? 0,
        hint.period ?? "daily",
        repoJson.created_at
      );
      if (repoJson.stargazers_count > 40000) {
        starHistoryNote =
          "该仓库 Star 超过 40,000（超出 GitHub REST API 分页上限），曲线基于当前总 Star 与周期新增平滑推算，仅供参考。";
      }
    }

    const licenseName =
      repoJson.license?.spdx_id && repoJson.license.spdx_id !== "NOASSERTION"
        ? repoJson.license.spdx_id
        : repoJson.license?.name ?? null;

    const payload: RepoDetailResponse = {
      fullName: repoJson.full_name,
      owner: repoJson.owner.login,
      name: repoJson.name,
      url: repoJson.html_url,
      homepage: repoJson.homepage || null,
      description: repoJson.description,
      language: repoJson.language,
      languageColor: getLanguageColor(repoJson.language),
      stars: repoJson.stargazers_count,
      forks: repoJson.forks_count,
      watchers: repoJson.subscribers_count ?? repoJson.watchers_count ?? 0,
      openIssues: repoJson.open_issues_count,
      defaultBranch: repoJson.default_branch,
      license: licenseName,
      topics: (repoJson.topics ?? []).slice(0, 12),
      createdAt: repoJson.created_at,
      updatedAt: repoJson.updated_at,
      pushedAt: repoJson.pushed_at,
      avatarUrl: repoJson.owner.avatar_url ?? null,
      languages,
      readme,
      readmeError,
      starHistory,
      starHistoryMode,
      starHistoryNote,
      cachedAt: new Date().toISOString(),
      stale: false,
      rateLimit,
    };

    const entry = setCacheEntry(cacheKey, payload, REPO_DETAIL_TTL_MS);
    payload.cachedAt = entry.cachedAt;
    return payload;
  });
}
