# 🔥 GitHub 热门项目热度榜（GitHub Hot Rank）

[![Windows 安装](https://img.shields.io/badge/Windows-安装桌面应用-0078D6?logo=windows&logoColor=white)](https://wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc/?sharecode=Y5ZZL73JDN&install=1&platform=windows)
[![Android 安装](https://img.shields.io/badge/Android-安装到主屏-3DDC84?logo=android&logoColor=white)](https://wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc/?sharecode=Y5ZZL73JDN&install=1&platform=android)
[![在线体验](https://img.shields.io/badge/在线体验-立即打开-2ea043?logo=googlechrome&logoColor=white)](https://wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc/?sharecode=Y5ZZL73JDN)

![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-2.15-2ea043)
![License MIT](https://img.shields.io/badge/License-MIT-2ea043)

面向中文开发者的 GitHub 实时热度榜单 Web 应用，采用 GitHub 原生深色科技风格（主色 `#2ea043` + 热度橙红渐变），帮助开发者一眼看清此刻 GitHub 上最火的 Top 50 开源项目。**无需配置 API Key 即可开箱运行。**

### 安装到 Windows / Android（PWA）

本项目支持 **PWA（渐进式 Web 应用）**：打开在线地址即可像原生应用一样安装到电脑桌面或手机主屏，离线时也会展示离线页。

| 平台 | 一键入口 | 安装步骤 |
| :---: | --- | --- |
| Windows | [![Windows 安装](https://img.shields.io/badge/Windows-安装桌面应用-0078D6?logo=windows&logoColor=white)](https://wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc/?sharecode=Y5ZZL73JDN&install=1&platform=windows) | 用 Chrome / Edge 打开链接 → 点击弹窗里的「一键安装到本机」→ 在浏览器确认框中点击「安装」，应用会出现在开始菜单与桌面 |
| Android | [![Android 安装](https://img.shields.io/badge/Android-安装到主屏-3DDC84?logo=android&logoColor=white)](https://wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc/?sharecode=Y5ZZL73JDN&install=1&platform=android) | 用 Chrome / Edge 打开链接 → 点击弹窗里的「一键安装到本机」（或浏览器菜单「添加到主屏幕」）→ 确认后主屏出现「GitHub 热榜」图标 |
| iOS | — | 用 Safari 打开在线地址 → 分享按钮 → 「添加到主屏幕」 |

> 也可以直接访问 [在线体验](https://wbapp-qo97rdh9k2oclqgihcau0b.app.workbuddy.cc/?sharecode=Y5ZZL73JDN)，点击右上角「安装」按钮随时唤起安装引导。

## 📸 界面预览

| 桌面端（1440×900） | 移动端（375×812 · 无横向滚动） |
| :---: | :---: |
| ![桌面端首页截图](docs/screenshots/desktop-home.png) | ![移动端首页截图](docs/screenshots/mobile-375.png) |

## ✨ 核心功能

### P0 · 榜单首页
- **Top 50 热门项目卡片**：排名徽章（Top 3 专属色）、`owner/repo` 外链、项目简介、来源标签（`新星` / `Trending`）、语言色点、总 Star、Fork、周期新增 Star（明确区分实时 Trending 与估算值）、Hot Score（0–100 橙红渐变进度条）、最近推送时间、Topics 标签。
- **Hot Score 热度公式**（悬浮评分卡片即可查看当前项目的四维归一化得分明细）：
  ```text
  Hot Score = 周期新增 Star 归一 × 0.6
            + log10(总 Star + 1) 归一 × 0.2
            + Fork/Star 比归一（上限 0.35） × 0.1
            + 最近推送新鲜度（指数衰减 exp(-hours/72)） × 0.1
  ```
- **多维筛选与 URL Query 同步**：时间范围（今日 / 本周 / 本月）、编程语言多选、关键词搜索（支持防抖，匹配项目名 / 描述 / Topic / 语言）、最低 Star 阈值、排序（热度 / 新增 / 总 Star）。所有条件双向同步至 URL 查询参数，刷新页面或分享链接不丢失。
- **顶部数据概览**：上榜项目总数、周期新增 Star 合计（周期切换时自动骨架占位避免闪现旧值）、语言分布 Top 5（Recharts 柱图 + 可点击筛选胶囊）、最后更新时间、API 剩余配额与手动刷新（含 5 分钟缓存冷却保护）。
- **响应式与体验**：桌面 3 列 / 平板 2 列 / 手机 1 列，`375px` 宽度无横向滚动；卡片 hover 抬升、加载骨架屏、空状态与可重试错误态齐全。

### P1 · 项目详情抽屉
- **近 30 天 Star 增长曲线**：Recharts 面积图，明确标注数据依据（`真实 Stargazers 记录` vs `基于周期新增推算`）。
- **编程语言占比**：环形图 + GitHub 风格堆叠色条 + Top 8 语言百分比列表。
- **核心元数据**：Star / Fork / Watch / Open Issues / License / Topics / 官网与 GitHub 外链。
- **README.md 安全渲染**：基于 `react-markdown` + `remark-gfm` + `rehype-sanitize` 渲染，自动将相对图片与文档链接重写至 `raw.githubusercontent.com` / `github.com`。

### P2 · 效率工具
- **本地收藏**：基于 `localStorage` 持久化，支持右上角「收藏」计数与快速筛选。
- **最多 3 个项目横向对比**：底部悬浮对比栏 + 对比弹窗，内含 Hot Score 五维雷达图、核心指标柱状图与明细对照表。
- **一键复制 Markdown 周报**：基于当前筛选结果自动生成日报 / 周报 / 月报 Markdown（支持 Top 10 / 20 / 50 切换），可直接粘贴至飞书、Notion、语雀或 GitHub。

### 可选增强 · AI 一句话中文点评
- 服务端 `.env.local` 配置 `OPENAI_API_KEY` 后，自动为 Top 20 项目生成一句话中文点评（兼容任意 OpenAI 接口）；未配置时自动隐藏，不阻塞主榜单。

### 可选增强 · PWA 离线与安装
- `app/manifest.ts` 声明应用名、主题色、`standalone` 显示模式与 192 / 512 / maskable 图标；图标由 `app/icons/[file]/route.tsx` 基于 `next/og` 动态生成。
- `public/sw.js` 提供 Service Worker：静态资源缓存优先、API 网络优先并回退缓存、导航请求失败时回退到最近页面或 `public/offline.html`。
- 顶部栏新增「安装」按钮（`components/pwa-client.tsx`），支持浏览器 `beforeinstallprompt` 一键安装，也提供 Windows / Android / iOS 分平台图文引导；带 `?install=1&platform=windows|android` 时自动弹出对应引导。

## 🛠️ 技术栈

- **框架**：Next.js 15（App Router）+ React 19 + TypeScript 5.9（严格模式）
- **样式与组件**：Tailwind CSS 3.4 + shadcn/ui 风格原语（Radix UI + CVA + tailwind-merge）+ lucide-react
- **图表与解析**：Recharts 2.15 + Cheerio（服务端 Trending HTML 解析）+ react-markdown / remark-gfm / rehype-sanitize + Zod + Sonner
- **包管理**：pnpm

## 🚀 快速启动

环境要求：**Node.js >= 20**、**pnpm >= 9**（亦可使用 npm）。

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/cuirenzhe666-sys/github-hot-rank.git
cd github-hot-rank
pnpm install

# 2. （可选）配置环境变量
cp .env.example .env.local

# 3. 开发模式启动
pnpm dev
# 访问 http://localhost:3000

# 4. 类型检查、Lint 与生产构建
pnpm typecheck
pnpm lint
pnpm build
pnpm start
```

### 可选环境变量（`.env.local`）

所有环境变量仅在服务端 Route Handler 中读取，**切勿添加 `NEXT_PUBLIC_` 前缀**，也不要提交 `.env.local` 至版本库：

| 变量名 | 必填 | 默认值 | 说明 |
| --- | :---: | --- | --- |
| `GITHUB_TOKEN` | 否 | — | GitHub PAT，将限流上限从 60 次/小时提升至 5000 次/小时（Search 10→30 次/分钟） |
| `OPENAI_API_KEY` | 否 | — | 配置后为 Top 20 项目生成一句话中文点评 |
| `OPENAI_BASE_URL` | 否 | `https://api.openai.com/v1` | OpenAI 兼容接口地址 |
| `OPENAI_MODEL` | 否 | `gpt-4o-mini` | 模型名称 |

## 🔌 数据源、服务端代理与降级策略

所有外部请求均通过 Next.js Route Handler 代理，避免浏览器 CORS，并统一 `User-Agent`、超时控制（10s）与错误处理：

- **`GET /api/trending?period=daily|weekly|monthly&refresh=0|1`**
  - 新项目：`/search/repositories?q=created:>{7天前/30天前} stars:>50&sort=stars&order=desc&per_page=50`
  - 活跃项目：`/search/repositories?q=pushed:>{1天前} stars:>1000&sort=stars&order=desc&per_page=50`
  - 周期新增 Star：服务端解析 `https://github.com/trending?since={daily|weekly|monthly}` HTML
- **`GET /api/repo/[owner]/[repo]?delta=...&period=...`**
  - 并行代理 `/repos/{owner}/{repo}`、`/languages`、`/readme`（`Accept: application/vnd.github.raw`）
  - 严格校验 `owner` / `repo` 参数格式（防止 SSRF / 路径穿越）

### 缓存与限流降级表

| 场景 | 策略 |
| --- | --- |
| 常规请求缓存 | 内存 + `.cache/` 磁盘持久化缓存 **10 分钟**；详情缓存 **30 分钟**；并发请求自动去重（Single-flight） |
| 手动刷新保护 | 保留 **5 分钟** 冷却窗口，界面展示倒计时，防止连点耗尽未登录配额 |
| Trending HTML 失败 | 降级为增速估算（未满 7 天新项目按 `created_velocity` 日均增速估算，满 7 天按 `近7天÷7估算`，活跃老项目按 `active_estimate`），在顶部与卡片以黄色徽章明确标注 |
| Search API 403/429 或异常 | 存在旧缓存时返回旧缓存并在顶部醒目提示「数据来自 X 分钟前」；无缓存但 Trending 成功时展示 Trending 实时数据并提示配额受限 |
| 全部失败且无缓存 | 返回真实 HTTP 错误状态与可重试错误态 UI，**禁止使用假数据冒充实时榜单** |
| Star 历史曲线限制 | GitHub REST API 不直接提供每日快照，且分页上限 400 页（40,000 条）。Star ≤ 40,000 且剩余配额 > 12 时尝试拉取最近 100 条真实 `starred_at`；其余情况基于当前总 Star 与周期新增平滑推算并在抽屉明确标注 |

## 🔒 安全设计

- 绝无硬编码 Token；所有敏感环境变量仅限服务端访问，`.gitignore` 已排除 `.env.local` 与 `.cache/`。
- README 渲染启用 `rehype-sanitize`，全站未使用 `dangerouslySetInnerHTML`。
- 外链协议校验（仅允许 `http:` / `https:`）与仓库名正则白名单校验。

## 📁 目录结构

```text
app/
  api/
    trending/route.ts             # 榜单聚合与缓存代理
    repo/[owner]/[repo]/route.ts  # 仓库详情 / 语言 / README 代理
  globals.css                     # 深色主题、渐变与 README 排版样式
  layout.tsx                      # 根布局、Metadata 与 Tooltip/Toaster
  page.tsx                        # 首页入口
components/
  ui/                             # shadcn/ui 风格基础组件
  header.tsx                      # 顶部栏（收藏 / 周报 / 冷却刷新）
  stats-bar.tsx                   # KPI 概览与 Top 5 语言柱图
  filter-toolbar.tsx              # URL 同步筛选与排序栏
  repo-card.tsx                   # Top 50 卡片与 Hot Score 悬浮公式
  repo-card-skeleton.tsx          # 加载骨架屏
  repo-detail-drawer.tsx          # P1 详情抽屉
  compare-bar.tsx                 # P2 悬浮对比栏
  compare-modal.tsx               # P2 对比弹窗（雷达图 / 柱状图 / 表格）
  weekly-report-modal.tsx         # P2 Markdown 周报弹窗与一键复制
  dashboard-client.tsx            # 主交互编排与 URL/localStorage 同步
lib/
  cache.ts                        # 内存 + 磁盘缓存与 Single-flight 去重
  github.ts                       # GitHub API v3、Trending 解析与降级逻辑
  hot-score.ts                    # Hot Score 四维评分引擎
  llm.ts                          # 可选 OpenAI 兼容中文一句话点评
  markdown-report.ts              # Markdown 报告生成器
  utils.ts                        # 数字/时间格式化、语言色与 URL 安全工具
types/
  repo.ts                         # TypeScript 类型定义
docs/screenshots/                 # 桌面端与移动端实测截图
```

## ✅ 验收与实测记录

- [x] **`pnpm build` 零报错，首屏 3 秒内可见**：`tsc --noEmit` / `next lint` / `next build`（4.4s）全绿；生产模式实测 `domcontentloaded` **142ms**、50 张卡片渲染可见 **295ms**、`networkidle` **781ms**。
- [x] **断网或限流不白屏**：完整实现旧缓存回退（「数据来自 X 分钟前」横幅）与无缓存错误重试态，禁止伪造实时数据。
- [x] **筛选 / 搜索 / 排序刷新保持**：实测 `?period=weekly&langs=Python&minStars=1000&sort=stars` 刷新后完整恢复。
- [x] **375px 宽度无横向滚动**：实测容器宽度 `367.33px <= 375px`，横向滚动偏移 `0px`，卡片单列排列。
- [x] **无控制台报错、无硬编码 Token**：浏览器控制台 `0` 错误，正则扫描确认无敏感密钥或 `dangerouslySetInnerHTML`。

## License

[MIT](LICENSE)
