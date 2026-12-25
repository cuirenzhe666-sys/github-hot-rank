"use client";

import { GitCompareArrows, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TrendingRepo } from "@/types/repo";

interface CompareBarProps {
  items: TrendingRepo[];
  onRemove: (fullName: string) => void;
  onClear: () => void;
  onOpenCompare: () => void;
}

export function CompareBar({
  items,
  onRemove,
  onClear,
  onOpenCompare,
}: CompareBarProps) {
  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 rounded-xl border border-[#2ea043]/60 bg-[#161b22]/95 p-3 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-md">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#3fb950]">
            <GitCompareArrows className="h-3.5 w-3.5" />
            已选 {items.length}/3
          </span>
          {items.map((repo) => (
            <span
              key={repo.fullName}
              className="inline-flex max-w-[170px] items-center gap-1 rounded-full border border-[#30363d] bg-[#0d1117] px-2 py-0.5 text-xs text-[#e6edf3]"
            >
              <span className="truncate">{repo.name}</span>
              <button
                type="button"
                onClick={() => onRemove(repo.fullName)}
                className="shrink-0 text-[#8b949e] hover:text-[#ff7b72]"
                aria-label={`移除 ${repo.fullName}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-8 gap-1 text-xs text-[#8b949e] hover:text-[#ff7b72]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={onOpenCompare}
            disabled={items.length < 2}
            className="h-8 gap-1.5 text-xs"
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            {items.length < 2 ? "再选 1 个对比" : "开始对比"}
          </Button>
        </div>
      </div>
    </div>
  );
}
