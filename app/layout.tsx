import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: "GitHub 热门项目热度榜 | 实时趋势洞察",
  description:
    "帮助中文开发者一眼看清此刻 GitHub 上最火的 Top 50 开源项目：实时热度评分、语言分布、Star 趋势曲线、README 预览、收藏与对比及 Markdown 周报。",
  applicationName: "GitHub 热门项目热度榜",
  appleWebApp: {
    capable: true,
    title: "GitHub 热榜",
    statusBarStyle: "black",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d1117",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen font-sans selection:bg-[#2ea043]/30 selection:text-white">
        <TooltipProvider delayDuration={150}>
          {children}
        </TooltipProvider>
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#161b22",
              border: "1px solid #30363d",
              color: "#e6edf3",
            },
          }}
        />
      </body>
    </html>
  );
}
