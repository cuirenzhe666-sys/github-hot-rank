import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "GitHub 热门项目热度榜",
    short_name: "GitHub 热榜",
    description:
      "一眼看清此刻 GitHub 上最火的 Top 50 开源项目：Hot Score 热度评分、语言分布、Star 趋势曲线、README 预览、收藏对比与 Markdown 周报。",
    lang: "zh-CN",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0d1117",
    theme_color: "#0d1117",
    categories: ["developer tools", "productivity", "news"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "今日热榜",
        short_name: "今日",
        description: "查看今日 GitHub 热门项目 Top 50",
        url: "/?period=daily",
      },
      {
        name: "本周热榜",
        short_name: "本周",
        description: "查看本周 GitHub 热门项目 Top 50",
        url: "/?period=weekly",
      },
      {
        name: "本月热榜",
        short_name: "本月",
        description: "查看本月 GitHub 热门项目 Top 50",
        url: "/?period=monthly",
      },
    ],
  };
}
