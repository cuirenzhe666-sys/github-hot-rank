"use client";

import { useMemo, useState } from "react";
import { Check, Copy, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generateMarkdownReport } from "@/lib/markdown-report";
import { getPeriodLabel } from "@/lib/utils";
import type { Period, TrendingRepo } from "@/types/repo";

interface WeeklyReportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repos: TrendingRepo[];
  period: Period;
  generatedAt?: string;
  isFiltered: boolean;
}

export function WeeklyReportModal({
  open,
  onOpenChange,
  repos,
  period,
  generatedAt,
  isFiltered,
}: WeeklyReportModalProps) {
  const [topN, setTopN] = useState<number>(10);
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(
    () =>
      generateMarkdownReport(repos, period, {
        topN,
        generatedAt,
        isFiltered,
      }),
    [repos, period, topN, generatedAt, isFiltered]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = markdown;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    toast.success("已复制 Markdown 周报到剪贴板");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#3fb950]" />
            Markdown {getPeriodLabel(period)}报导出
          </DialogTitle>
          <DialogDescription>
            基于当前{isFiltered ? "筛选结果" : "榜单数据"}自动生成可直接粘贴至飞书、Notion、语雀或 GitHub 的周报 Markdown。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#30363d] bg-[#0d1117] p-0.5">
            {[10, 20, 50].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setTopN(n)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  topN === n
                    ? "bg-[#21262d] text-[#f0f6fc]"
                    : "text-[#8b949e] hover:text-[#e6edf3]"
                }`}
              >
                Top {n}
              </button>
            ))}
          </div>

          <Button
            variant="default"
            size="sm"
            onClick={handleCopy}
            className="gap-1.5"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                已复制
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                一键复制 Markdown
              </>
            )}
          </Button>
        </div>

        <pre className="max-h-[55vh] overflow-auto rounded-lg border border-[#30363d] bg-[#0d1117] p-4 font-mono text-xs leading-relaxed text-[#c9d1d9] whitespace-pre-wrap break-words">
          {markdown}
        </pre>
      </DialogContent>
    </Dialog>
  );
}
