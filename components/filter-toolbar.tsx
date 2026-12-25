"use client";

import { useEffect, useState } from "react";
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  Code2,
  FilterX,
  Search,
  Star,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  FilterState,
  LanguageDistributionItem,
  Period,
  SortOption,
} from "@/types/repo";

interface FilterToolbarProps {
  filters: FilterState;
  availableLanguages: LanguageDistributionItem[];
  onChange: (patch: Partial<FilterState>) => void;
  onReset: () => void;
}

const PERIOD_OPTIONS: Array<{ value: Period; label: string }> = [
  { value: "daily", label: "今日" },
  { value: "weekly", label: "本周" },
  { value: "monthly", label: "本月" },
];

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: "hot", label: "热度" },
  { value: "delta", label: "新增" },
  { value: "stars", label: "总 Star" },
];

const MIN_STAR_OPTIONS = [
  { value: 0, label: "不限 Star" },
  { value: 100, label: "≥ 100" },
  { value: 500, label: "≥ 500" },
  { value: 1000, label: "≥ 1k" },
  { value: 5000, label: "≥ 5k" },
  { value: 10000, label: "≥ 1万" },
  { value: 50000, label: "≥ 5万" },
];

export function FilterToolbar({
  filters,
  availableLanguages,
  onChange,
  onReset,
}: FilterToolbarProps) {
  const [searchDraft, setSearchDraft] = useState(filters.q);

  useEffect(() => {
    setSearchDraft(filters.q);
  }, [filters.q]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (searchDraft !== filters.q) {
        onChange({ q: searchDraft });
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchDraft, filters.q, onChange]);

  const toggleLang = (lang: string) => {
    const exists = filters.langs.includes(lang);
    const next = exists
      ? filters.langs.filter((l) => l !== lang)
      : [...filters.langs, lang];
    onChange({ langs: next });
  };

  const hasActiveFilter =
    filters.langs.length > 0 ||
    filters.q.trim().length > 0 ||
    filters.minStars > 0 ||
    filters.favoritesOnly ||
    filters.sort !== "hot";

  return (
    <section className="rounded-xl border border-[#30363d] bg-[#161b22]/90 p-3 sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Period + Search */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center lg:flex-1">
          {/* Period segmented control */}
          <div
            className="inline-flex shrink-0 rounded-lg border border-[#30363d] bg-[#0d1117] p-0.5"
            role="tablist"
            aria-label="时间范围"
          >
            {PERIOD_OPTIONS.map((opt) => {
              const active = filters.period === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChange({ period: opt.value })}
                  className={`flex-1 rounded-md px-3.5 py-1.5 text-xs font-medium transition-all sm:flex-none ${
                    active
                      ? "bg-[#2ea043] text-white shadow-sm"
                      : "text-[#8b949e] hover:text-[#e6edf3]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Search input */}
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e7681]" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="搜索项目名、描述或 Topic..."
              className="pl-8 pr-8 text-xs sm:text-sm"
              aria-label="关键词搜索"
            />
            {searchDraft && (
              <button
                type="button"
                onClick={() => {
                  setSearchDraft("");
                  onChange({ q: "" });
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#8b949e] hover:bg-[#21262d] hover:text-[#e6edf3]"
                aria-label="清除搜索"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Language multi-select, Min stars, Sort, Reset */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Language Multi-Select */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-[#8b949e]" />
                <span>语言</span>
                {filters.langs.length > 0 && (
                  <span className="rounded bg-[#2ea043]/25 px-1.5 py-0.5 font-mono text-[10px] text-[#3fb950]">
                    {filters.langs.length}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-2">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-medium text-[#c9d1d9]">
                  筛选编程语言（可多选）
                </span>
                {filters.langs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChange({ langs: [] })}
                    className="text-[11px] text-[#58a6ff] hover:underline"
                  >
                    清空
                  </button>
                )}
              </div>
              <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
                {availableLanguages
                  .filter((l) => l.language !== "Other")
                  .map((item) => {
                    const selected = filters.langs.includes(item.language);
                    return (
                      <button
                        key={item.language}
                        type="button"
                        onClick={() => toggleLang(item.language)}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors ${
                          selected
                            ? "bg-[#2ea043]/20 text-[#f0f6fc]"
                            : "text-[#c9d1d9] hover:bg-[#21262d]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate">{item.language}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-[#8b949e]">
                            {item.count}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 text-[#3fb950]" />}
                        </span>
                      </button>
                    );
                  })}
                {availableLanguages.filter((l) => l.language !== "Other").length === 0 && (
                  <p className="py-4 text-center text-xs text-[#6e7681]">暂无可选语言</p>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* Minimum Stars */}
          <div className="relative inline-flex items-center">
            <Star className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#d29922]" />
            <select
              aria-label="最低 Star 数"
              value={filters.minStars}
              onChange={(e) => onChange({ minStars: Number(e.target.value) })}
              className="h-8 appearance-none whitespace-nowrap rounded-md border border-[#30363d] bg-[#161b22] pl-7 pr-7 text-xs leading-8 text-[#e6edf3] transition-colors hover:border-[#8b949e]/60 focus:border-[#2ea043] focus:outline-none focus:ring-1 focus:ring-[#2ea043]"
            >
              {MIN_STAR_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#161b22]">
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#8b949e]" />
          </div>

          {/* Sort */}
          <div className="inline-flex items-center rounded-md border border-[#30363d] bg-[#0d1117] p-0.5">
            <ArrowDownWideNarrow className="mx-1.5 hidden h-3.5 w-3.5 text-[#8b949e] sm:block" />
            {SORT_OPTIONS.map((opt) => {
              const active = filters.sort === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ sort: opt.value })}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#21262d] text-[#f0f6fc]"
                      : "text-[#8b949e] hover:text-[#e6edf3]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilter && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="gap-1 text-xs text-[#8b949e] hover:text-[#ff7b72]"
            >
              <FilterX className="h-3.5 w-3.5" />
              重置
            </Button>
          )}
        </div>
      </div>

      {/* Selected language pills */}
      {filters.langs.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#21262d] pt-2.5">
          <span className="text-[11px] text-[#8b949e]">已选语言：</span>
          {filters.langs.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => toggleLang(lang)}
              className="inline-flex items-center gap-1 rounded-full border border-[#2ea043]/40 bg-[#2ea043]/15 px-2 py-0.5 text-[11px] text-[#3fb950] transition-colors hover:bg-[#2ea043]/25"
            >
              {lang}
              <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
