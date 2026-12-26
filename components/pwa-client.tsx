"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Flame,
  MonitorDown,
  Share,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type GuidePlatform = "windows" | "android" | "ios";
type DetectedPlatform = GuidePlatform | "other";

const PLATFORM_TABS: {
  id: GuidePlatform;
  label: string;
  icon: typeof MonitorDown;
}[] = [
  { id: "windows", label: "Windows", icon: MonitorDown },
  { id: "android", label: "Android", icon: Smartphone },
  { id: "ios", label: "iPhone / iPad", icon: Share },
];

const INSTALL_STEPS: Record<GuidePlatform, string[]> = {
  windows: [
    "使用 Chrome 或 Edge 打开本页面（需 HTTPS 或 localhost）。",
    "点击地址栏右侧的「安装」图标（显示器形状）；或打开浏览器菜单 →「应用」→「将此站点安装为应用」。",
    "在确认弹窗中点击「安装」，之后可从开始菜单、桌面或任务栏以独立窗口启动。",
  ],
  android: [
    "使用 Chrome 或 Edge 打开本页面。",
    "点击右上角「⋮」菜单，选择「安装应用」或「添加到主屏幕」。",
    "确认后主屏幕会出现「GitHub 热榜」图标，以全屏独立窗口运行。",
  ],
  ios: [
    "使用 Safari 打开本页面。",
    "点击底部工具栏的「分享」按钮，选择「添加到主屏幕」。",
    "点击右上角「添加」，即可从主屏幕图标启动。",
  ],
};

function detectPlatform(): DetectedPlatform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  ) {
    return "ios";
  }
  if (/Windows/i.test(ua)) return "windows";
  return "other";
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function toGuidePlatform(platform: DetectedPlatform): GuidePlatform {
  return platform === "android" || platform === "ios" ? platform : "windows";
}

/**
 * 顶部「安装」入口 + PWA 安装引导弹窗。
 * - 浏览器触发 beforeinstallprompt 时：一键唤起原生安装确认框
 * - 否则：按平台展示 Windows / Android / iOS 的图文步骤
 * - 访问链接带 ?install=1 时自动打开引导（README 徽章链接使用）
 * - 生产环境注册 /sw.js，提供离线兜底
 */
export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<GuidePlatform>("windows");
  const [installing, setInstalling] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const platform = detectPlatform();
    setActiveTab(toGuidePlatform(platform));

    if (isStandaloneMode()) {
      setInstalled(true);
      return;
    }

    // 注册 Service Worker（仅生产构建；开发模式跳过避免缓存干扰 HMR）
    if (
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // 注册失败不影响主功能
      });
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      promptRef.current = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      promptRef.current = null;
      setDeferredPrompt(null);
      setInstalled(true);
      setGuideOpen(false);
      toast.success("已安装到本机，可从桌面 / 主屏幕启动「GitHub 热榜」");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // 支持 README 徽章链接 /?install=1 自动打开安装引导
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("install") !== "1") return;

    if (!isStandaloneMode()) {
      const requested = params.get("platform");
      const tab: GuidePlatform =
        requested === "android" || requested === "ios" || requested === "windows"
          ? requested
          : toGuidePlatform(detectPlatform());
      setActiveTab(tab);
      setGuideOpen(true);
    }

    // 打开后清理 install / platform，保持筛选 URL 干净
    params.delete("install");
    params.delete("platform");
    const qs = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`
    );
  }, []);

  const openGuide = useCallback(() => {
    setActiveTab(toGuidePlatform(detectPlatform()));
    setGuideOpen(true);
  }, []);

  const handleInstall = useCallback(async () => {
    const promptEvent = promptRef.current;
    if (!promptEvent) {
      openGuide();
      return;
    }

    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        toast.success("正在安装「GitHub 热榜」…");
      } else {
        toast.info("已取消安装，可随时点击右上角「安装」再次尝试");
      }
    } catch {
      openGuide();
    } finally {
      promptRef.current = null;
      setDeferredPrompt(null);
      setInstalling(false);
    }
  }, [openGuide]);

  if (installed) return null;

  const steps = INSTALL_STEPS[activeTab];

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={handleInstall}
        disabled={installing}
        className="gap-1.5 border-[#2ea043]/45 text-[#3fb950] hover:border-[#3fb950] hover:text-[#56d364]"
        aria-label="安装应用到本机"
      >
        <Download className="h-3.5 w-3.5" />
        <span>安装</span>
      </Button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-w-lg gap-5">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#f0883e]/40 bg-gradient-to-br from-[#ff7b72]/25 via-[#f0883e]/20 to-[#2ea043]/20">
                <Flame className="h-5 w-5 text-[#ff7b72]" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg">
                  安装「GitHub 热榜」到本机
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs leading-relaxed">
                  以 PWA 方式安装，无需应用商店，安装后像原生应用一样从桌面 /
                  主屏幕独立窗口打开。
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {deferredPrompt && (
            <div className="rounded-lg border border-[#2ea043]/45 bg-[#2ea043]/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-[#56d364]">
                <Sparkles className="h-3.5 w-3.5" />
                当前浏览器支持一键安装
              </div>
              <Button
                variant="default"
                size="sm"
                onClick={handleInstall}
                disabled={installing}
                className="mt-2.5 w-full gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                {installing ? "正在唤起安装…" : "一键安装到本机"}
              </Button>
            </div>
          )}

          <div className="flex gap-1.5 rounded-lg border border-[#30363d] bg-[#0d1117] p-1">
            {PLATFORM_TABS.map((tab) => {
              const TabIcon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#58a6ff]/70 ${
                    active
                      ? "bg-[#21262d] text-[#f0f6fc] shadow-[inset_0_0_0_1px_rgba(46,160,67,0.55)]"
                      : "text-[#8b949e] hover:text-[#e6edf3]"
                  }`}
                  aria-pressed={active}
                >
                  <TabIcon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <ol className="space-y-2.5">
            {steps.map((step, index) => (
              <li
                key={step}
                className="flex gap-3 rounded-lg border border-[#21262d] bg-[#0d1117]/70 p-3 text-xs leading-relaxed text-[#c9d1d9]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2ea043]/20 font-mono text-[11px] font-semibold text-[#3fb950]">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="flex items-start gap-2 rounded-lg border border-[#30363d] bg-[#0d1117]/60 p-3 text-[11px] leading-relaxed text-[#8b949e]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3fb950]" />
            <span>
              安装后的应用与网页版共享同一套实时数据（需联网访问 GitHub
              接口），不占用应用商店下载，也不会在后台常驻。
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
