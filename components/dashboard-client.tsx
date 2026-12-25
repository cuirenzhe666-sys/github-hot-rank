"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bookmark,
  FilterX,
  RefreshCw,
  SearchX,
} from "lucide-react";
import { toast } from "sonner";
import { CompareBar } from "@/components/compare-bar";
import { CompareModal } from "@/components/compare-modal";
import { FilterToolbar } from "@/components/filter-toolbar";
import { Header } from "@/components/header";
import { RepoCard } from "@/components/repo-card";
import { RepoCardSkeletonGrid } from "@/components/repo-card-skeleton";
import { RepoDetailDrawer } from "@/components/repo-detail-drawer";
import { StatsBar } from "@/components/stats-bar";
import { Button } from "@/components/ui/button";
import { WeeklyReportModal } from "@/components/weekly-report-modal";
import { HOT_SCORE_FORMULA_TEXT, sortRepos } from "@/lib/hot-score";
import type {
  FilterState,
  Period,
  SortOption,
  TrendingRepo,
  TrendingResponse,
} from "@/types/repo";

const FAVORITES_STORAGE_KEY = "github-hot-rank:favorites:v1";

function parsePeriod(val: string | null): Period {
  if (val === "weekly" || val === "monthly") return val;
  return "daily";
}

function parseSort(val: string | null): SortOption {
  if (val === "delta" || val === "stars") return val;
  return "hot";
}

function parseMinStars(val: string | null): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

export function DashboardClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Single source of truth: URL query parameters
  const filters: FilterState = useMemo(() => {
    const rawLangs = searchParams.get("langs");
    return {
      period: parsePeriod(searchParams.get("period")),
      langs: rawLangs
        ? rawLangs
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      q: searchParams.get("q") ?? "",
      minStars: parseMinStars(searchParams.get("minStars")),
      sort: parseSort(searchParams.get("sort")),
      favoritesOnly: searchParams.get("fav") === "1",
    };
  }, [searchParams]);

  const updateFilters = useCallback(
    (patch: Partial<FilterState>) => {
      const next: FilterState = { ...filters, ...patch };
      const params = new URLSearchParams();
      if (next.period !== "daily") params.set("period", next.period);
      if (next.langs.length > 0) params.set("langs", next.langs.join(","));
      if (next.q.trim()) params.set("q", next.q.trim());
      if (next.minStars > 0) params.set("minStars", String(next.minStars));
      if (next.sort !== "hot") params.set("sort", next.sort);
      if (next.favoritesOnly) params.set("fav", "1");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [filters, pathname, router]
  );

  const resetFilters = useCallback(() => {
    const params = new URLSearchParams();
    if (filters.period !== "daily") params.set("period", filters.period);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [filters.period, pathname, router]);

  // Remote data state
  const [data, setData] = useState<TrendingResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState<number>(0);

  // Local P2 states
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesHydrated, setFavoritesHydrated] = useState(false);
  const [compareList, setCompareList] = useState<TrendingRepo[]>([]);

  // Drawers / Modals
  const [selectedRepo, setSelectedRepo] = useState<TrendingRepo | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  // Hydrate favorites from localStorage on mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setFavorites(parsed.filter((s): s is string => typeof s === "string"));
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setFavoritesHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!favoritesHydrated) return;
    try {
      window.localStorage.setItem(
        FAVORITES_STORAGE_KEY,
        JSON.stringify(favorites)
      );
    } catch {
      // Ignore storage errors
    }
  }, [favorites, favoritesHydrated]);

  // Cooldown ticker
  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  const fetchTrending = useCallback(
    async (period: Period, isManualRefresh = false) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const url = `/api/trending?period=${period}${isManualRefresh ? "&refresh=1" : ""}`;
        const res = await fetch(url, {
          signal: controller.signal,
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || `请求失败（HTTP ${res.status}）`);
        }
        const payload = json as TrendingResponse;
        setData(payload);
        setCooldownLeft(payload.meta.refreshCooldownSeconds ?? 0);

        if (isManualRefresh) {
          if (payload.meta.stale) {
            toast.warning(payload.meta.staleReason || "触发限流，已展示缓存数据");
          } else {
            toast.success("榜单数据已更新");
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        const msg =
          err instanceof Error
            ? err.message
            : "网络异常，无法获取 GitHub 榜单数据";
        setError(msg);
        if (isManualRefresh) {
          toast.error(msg);
        }
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  // Refetch when period changes
  useEffect(() => {
    fetchTrending(filters.period, false);
    return () => {
      abortRef.current?.abort();
    };
  }, [filters.period, fetchTrending]);

  const handleToggleFavorite = useCallback((fullName: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(fullName);
      if (exists) {
        toast.info(`已取消收藏 ${fullName}`);
        return prev.filter((item) => item !== fullName);
      }
      toast.success(`已收藏 ${fullName}`);
      return [fullName, ...prev];
    });
  }, []);

  const handleToggleCompare = useCallback((repo: TrendingRepo) => {
    setCompareList((prev) => {
      const exists = prev.some((item) => item.fullName === repo.fullName);
      if (exists) {
        return prev.filter((item) => item.fullName !== repo.fullName);
      }
      if (prev.length >= 3) {
        toast.warning("最多同时对比 3 个项目");
        return prev;
      }
      return [...prev, repo];
    });
  }, []);

  const handleToggleLanguage = useCallback(
    (lang: string) => {
      const exists = filters.langs.includes(lang);
      const next = exists
        ? filters.langs.filter((l) => l !== lang)
        : [...filters.langs, lang];
      updateFilters({ langs: next });
    },
    [filters.langs, updateFilters]
  );

  const handleOpenDetail = useCallback((repo: TrendingRepo) => {
    setSelectedRepo(repo);
    setDrawerOpen(true);
  }, []);

  // Client-side filtering & sorting on Top 50 payload
  const filteredRepos = useMemo(() => {
    const base = data?.repos ?? [];
    const query = filters.q.trim().toLowerCase();
    const favSet = new Set(favorites);

    const matched = base.filter((repo) => {
      if (filters.favoritesOnly && !favSet.has(repo.fullName)) {
        return false;
      }
      if (
        filters.langs.length > 0 &&
        (!repo.language || !filters.langs.includes(repo.language))
      ) {
        return false;
      }
      if (filters.minStars > 0 && repo.stars < filters.minStars) {
        return false;
      }
      if (query) {
        const hay = `${repo.fullName} ${repo.description ?? ""} ${repo.topics.join(" ")} ${repo.language ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return sortRepos(matched, filters.sort);
  }, [data, filters, favorites]);

  const filteredDeltaTotal = useMemo(
    () => filteredRepos.reduce((sum, r) => sum + r.periodStars, 0),
    [filteredRepos]
  );

  const isFiltered =
    filters.langs.length > 0 ||
    filters.q.trim().length > 0 ||
    filters.minStars > 0 ||
    filters.favoritesOnly;

  const compareNames = useMemo(
    () => new Set(compareList.map((r) => r.fullName)),
    [compareList]
  );

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        meta={data?.meta ?? null}
        loading={loading}
        refreshing={refreshing}
        cooldownLeft={cooldownLeft}
        favoritesCount={favorites.length}
        favoritesOnly={filters.favoritesOnly}
        onToggleFavorites={() =>
          updateFilters({ favoritesOnly: !filters.favoritesOnly })
        }
        onRefresh={() => fetchTrending(filters.period, true)}
        onOpenReport={() => setReportOpen(true)}
        canOpenReport={filteredRepos.length > 0}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 pb-24 sm:px-6 sm:py-6">
        {/* Error banner when keeping stale in-memory data visible */}
        {error && data && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#f85149]/50 bg-[#f85149]/10 px-4 py-2.5 text-xs text-[#ff7b72]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>刷新失败：{error}（已保留当前列表数据）</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchTrending(filters.period, true)}
              className="h-7 gap-1 border-[#f85149]/40 text-xs hover:bg-[#f85149]/20"
            >
              <RefreshCw className="h-3 w-3" />
              重试
            </Button>
          </div>
        )}

        {/* Top KPI Stats */}
        <StatsBar
          meta={data?.meta ?? null}
          filteredCount={filteredRepos.length}
          filteredDeltaTotal={filteredDeltaTotal}
          period={filters.period}
          loading={loading}
          selectedLangs={filters.langs}
          onToggleLanguage={handleToggleLanguage}
        />

        {/* Filters */}
        <FilterToolbar
          filters={filters}
          availableLanguages={data?.meta.allLanguages ?? []}
          onChange={updateFilters}
          onReset={resetFilters}
        />

        {/* Main Content Area */}
        {loading && !data ? (
          <RepoCardSkeletonGrid count={9} />
        ) : error && !data ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#f85149]/40 bg-[#161b22] px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#f85149]/40 bg-[#f85149]/10">
              <AlertTriangle className="h-6 w-6 text-[#ff7b72]" />
            </div>
            <h2 className="text-base font-semibold text-[#f0f6fc]">
              暂时无法获取 GitHub 榜单数据
            </h2>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-[#8b949e] sm:text-sm">
              {error}
            </p>
            <p className="mt-2 text-[11px] text-[#6e7681]">
              为保证数据真实性，应用不会用假数据冒充实时榜单；如频繁触发限流，可在服务端 .env.local 配置 GITHUB_TOKEN。
            </p>
            <Button
              variant="default"
              size="sm"
              onClick={() => fetchTrending(filters.period, false)}
              className="mt-5 gap-1.5"
            >
              <RefreshCw className="h-4 w-4" />
              重新加载
            </Button>
          </div>
        ) : filteredRepos.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#30363d] bg-[#161b22]/80 px-6 py-16 text-center">
            {filters.favoritesOnly ? (
              <Bookmark className="mb-3 h-10 w-10 text-[#6e7681]" />
            ) : (
              <SearchX className="mb-3 h-10 w-10 text-[#6e7681]" />
            )}
            <h2 className="text-sm font-semibold text-[#f0f6fc] sm:text-base">
              {filters.favoritesOnly
                ? "当前榜单中暂无匹配你的收藏项目"
                : "没有找到符合筛选条件的项目"}
            </h2>
            <p className="mt-1.5 max-w-sm text-xs text-[#8b949e]">
              {filters.favoritesOnly
                ? "你可以先在榜单卡片右上角点击书签图标收藏感兴趣的项目。"
                : "试试放宽最低 Star 阈值、减少语言选择或清空搜索关键词。"}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="mt-4 gap-1.5"
            >
              <FilterX className="h-3.5 w-3.5" />
              清空筛选条件
            </Button>
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 transition-opacity duration-200 md:grid-cols-2 xl:grid-cols-3 ${
              loading ? "opacity-60" : "opacity-100"
            }`}
          >
            {filteredRepos.map((repo, idx) => (
              <RepoCard
                key={repo.fullName}
                repo={repo}
                displayRank={idx + 1}
                period={filters.period}
                isFavorite={favorites.includes(repo.fullName)}
                isCompared={compareNames.has(repo.fullName)}
                compareFull={compareList.length >= 3}
                onSelect={handleOpenDetail}
                onToggleFavorite={handleToggleFavorite}
                onToggleCompare={handleToggleCompare}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-[#21262d] bg-[#0d1117]/80 px-4 py-5 text-center text-[11px] leading-relaxed text-[#6e7681] sm:px-6">
        <div className="mx-auto max-w-[1440px] space-y-1">
          <p>{HOT_SCORE_FORMULA_TEXT}</p>
          <p>
            数据源：GitHub REST API v3 &amp; GitHub Trending · 服务端 Route Handler 代理与 10 分钟缓存 · 禁止伪造实时数据
          </p>
        </div>
      </footer>

      {/* P1: Detail Drawer */}
      <RepoDetailDrawer
        repo={selectedRepo}
        period={filters.period}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        isFavorite={
          selectedRepo ? favorites.includes(selectedRepo.fullName) : false
        }
        onToggleFavorite={handleToggleFavorite}
      />

      {/* P2: Floating Compare Bar & Modal */}
      <CompareBar
        items={compareList}
        onRemove={(fullName) =>
          setCompareList((prev) => prev.filter((r) => r.fullName !== fullName))
        }
        onClear={() => setCompareList([])}
        onOpenCompare={() => setCompareOpen(true)}
      />

      <CompareModal
        open={compareOpen}
        onOpenChange={setCompareOpen}
        repos={compareList}
        period={filters.period}
      />

      {/* P2: Markdown Weekly Report Modal */}
      <WeeklyReportModal
        open={reportOpen}
        onOpenChange={setReportOpen}
        repos={filteredRepos}
        period={filters.period}
        generatedAt={data?.meta.cachedAt}
        isFiltered={isFiltered}
      />
    </div>
  );
}
