# ayixiayi · 个人网站

[个人主页](https://www.ayixiayi.com/) · [项目](https://www.ayixiayi.com/projects/) · [博客](https://www.ayixiayi.com/blog/) · [画册](https://www.ayixiayi.com/plates/)

![首页预览。双臂分列在简介两侧，肘关节曲线与动作同步。](docs/homepage.webp)

## 本地开发

需要 **Node.js >= 22.12.0**、npm 和安装了 fontTools 与 Brotli 的 Python 3。在仓库根目录运行：

```sh
npm ci
npm run dev
```

开发服务器默认位于 `http://localhost:4321`。依赖版本由 `package-lock.json` 锁定；修改依赖时请同步维护锁文件。

## 架构与维护入口

这是 **Astro 7 静态网站**：构建产物在 `dist/`，部署到 GitHub Pages，不需要应用服务器或数据库。浏览器脚本只负责搜索、交互和生成艺术等功能。

| 位置                                             | 用途                                           |
| ------------------------------------------------ | ---------------------------------------------- |
| `src/pages/`                                     | 首页、项目案例、博客、画册、关于及数据端点     |
| `src/data/`                                      | 站点资料、`now.json` 近况与 `plates.json` 图录 |
| `src/content/blog/`、`src/content/projects/`     | Markdown 文章与项目案例                        |
| `src/content.config.ts`                          | 文章与项目元数据校验                           |
| `src/lib/posts.ts`、`src/lib/projects.ts`        | 文章/项目筛选、排序、链接、年表与阅读时间      |
| `src/layouts/`、`src/components/`、`src/styles/` | 页面框架、交互组件（含题跋/评论）和样式        |
| `src/art/robot.ts`                               | 首页双臂运动学示意与视角控制                   |
| `src/art/landscape.ts`                           | 零依赖原生 Canvas 2D 程序风景引擎              |
| `scripts/subset-cjk-font.py`                     | 构建期中文字体子集化脚本（`fontTools`）        |
| `workers/comments/`                              | 自托管 Cloudflare Workers + D1 免登录评论后端  |
| `public/`                                        | 原样复制到站点的图片、Sveltia CMS 后台等       |
| `astro.config.mjs`                               | 静态输出、站点 URL、预取与 sitemap 配置        |

更换域名时，同时检查 `astro.config.mjs` 的 `site` 和 `src/data/site.ts` 的 `site.url`，避免 canonical、RSS 和 sitemap 地址不一致。

### 内容与站点功能

- 首页项目区的远山由 `src/pages/ridges.webp.ts` 在构建时生成。它与画册共用噪声函数和默认种子。桌面三栏共享一幅山景，手机单列依次取左、中、右三段。
- 首页依次展示双臂运动、项目、博客和近况。项目页展示所有公开案例，关于页按时间合并文章与项目里程碑。
- 项目案例由 `src/pages/projects/[slug].astro` 渲染。HG-RLT 的接管回放、OpenMem 的中文分词和 MusicBarOs 的手势音量分别由 `InterventionReplay`、`TokenExample`、`GestureVolume` 提供。三个示例都在本地运行，不连接机械臂、数据库或摄像头。
- 搜索索引在构建时生成到 `/search-index.json`，剥离 Markdown 语法后索引已发布文章、项目案例正文与画册图录；搜索在浏览器内执行。
- `/rss.xml` 提供带 `atom:link` 与文章 `<category>` 标签的 RSS 2.0 订阅，sitemap 由 Astro 集成生成。
- 文章页面自动将正文中的 `#` 标题降级以保证全页唯一 `<h1>`，生成目录（TOC）、文末「题跋」与点击按需加载的原生评论区（免登录，支持 Cloudflare Workers + D1 后端，部署说明见 `workers/comments/README.md`）。
- 标题使用 Newsreader 和 Noto Serif SC，正文使用 Manrope 和 Noto Sans SC，数值使用 IBM Plex Mono。所有字体均由本站提供，构建时 `scripts/subset-cjk-font.py` 分别为两种中文字体生成 WOFF2 子集。
- `src/lib/og.ts` 用 Satori 和 resvg 将文字与 SVG 运动轨迹合成为 1200 × 630 的分享图。默认图为 `/cover.png`，文章和项目分别使用 `/og/<文章>.png`、`/project-cards/<项目>.png`。
- 首页与关于页的年级（大一 … 大四 / Freshman … Senior）由 `src/data/site.ts` 中的入学年份在构建时算出，每年 9 月 1 日（北京时间）由工作流定时重新构建一次。
- [画册](https://www.ayixiayi.com/plates/)支持对照基特尔森的原画、按种子重画、复制链接和下载。原画署名与来源见画册和关于页，算法与素材说明见 [docs/art.md](docs/art.md)。

## 发布文章

在 `src/content/blog/` 新建 `.md` 文件，例如 `my-note.md`：

```markdown
---
title: '一篇新记录'
description: '用于列表、搜索和 RSS 的简短介绍。'
pubDate: 2026-09-22
slug: my-note
tags: ['随笔', '开发']
draft: true
---

## 从这里开始

正文使用 Markdown，图片可以放在 `public/images/uploads/`，通过
`/images/uploads/example.webp` 引用。
```

`title`、`description`、`pubDate` 必填，`slug`、`tags` 可选，`draft` 默认为 `false`。准备公开时设为 `draft: false`。

- `slug` 决定文章地址：上例构建后为 `/blog/my-note/`，只能包含小写字母、数字和连字符。省略或在后台留空时用文件名生成地址（中文文件名会得到中文地址）。文章发布后不要再改 `slug`，否则旧链接会失效。
- `tags` 每项一个标签。构建时会自动去掉 `#`/`＃`、拆开写在同一项里的多个标签（如 `＃随想＃recap`）并去重，所以从后台随手输入也不会产生错误标签。
- 标签中的 `/` 等路径特殊字符会转换为唯一的安全网址标识，页面仍显示原标签文字；现有普通标签的网址保持不变。

`getPublishedPosts()` 是公共内容边界：草稿不生成文章路由，也不进入博客列表、搜索索引和 RSS。**草稿不是保密机制**：文件仍在 Git 仓库中；不要写入密钥或私人材料。发布日期用于排序，不是定时发布开关。

### 内容管理入口

`/admin/` 与 `public/admin/config.yml` 使用固定版本并带 SRI 校验的 **Sveltia CMS**，沿用原有 GitHub OAuth 服务（`decap-oauth.ayixiayi.workers.dev`），支持在线编辑 `博客文章`、`项目案例`、`首页近况（now.json）` 与 `风景画册（plates.json）`。

**本地构建和测试不代表 OAuth 服务或远端写入权限已验证。** 如登录不可用，可直接编辑 Markdown / JSON；不要为静态站点临时添加认证后端或把令牌写入仓库。

## 首页双臂演示

`src/pages/traces.webp.ts` 在构建时绘制背景中的两组曲线，导出为 `/traces.webp`。桌面和手机首屏先显示 WebP 静帧。宽度达到 900 像素时，同一个 WebGL 画布分两个视口，分别显示左右臂。窄屏上共用一个视口，切换布局会保留视角和进度。演示进入视口且 WebGL 2 可用时，`MotionViewer` 按需加载 Three.js 和 `src/art/robot.ts`。8 秒动画支持播放、暂停、拖动进度、旋转视角和复位。

`src/art/kinematics.ts` 根据抓放轨迹和连杆长度计算肩、肘关节的角度。模型和两条曲线共用同一个时间参数。数值由简化模型计算。HG-RLT 项目页的人工接管回放单独使用该项目的回归测试样例。

WebGL 不可用时，宽屏和窄屏各有斜视、正视、俯视三张静帧可切换。禁用 JavaScript 时只显示斜视图。修改模型或镜头后，启动 `npm run dev` 或使用最新构建启动 `npm run preview`，再在另一终端运行以下命令更新 `public/images/arm-*.webp`。

```sh
node scripts/render-arm-previews.mjs http://127.0.0.1:4321/
```

## 画册海报与缩略图

`/plates/` 默认对照原画和种子 1847 的静态海报。输入种子、随机生成或打开 `/plates/?seed=4219` 时才加载 Canvas 2D 引擎。有效种子为 1 到 999999 之间的整数，旧链接 `/?seed=…` 会转到对应的画册页。

修改 `src/art/landscape.ts` 或 `src/data/plates.json` 后，保持开发或预览服务器运行，用以下命令更新 `public/images/landscape.webp` 和 `public/images/plates/seed-*.webp`。

```sh
npm run art:poster
```

可用 `npm run art:poster -- --poster-only` 只更新海报，或用 `npm run art:poster -- --plates` 只更新缩略图。服务器地址默认为 `http://127.0.0.1:4321/`，可在 `--` 后传入其他地址。

## 检查与测试

浏览器测试、双臂静帧和画册海报的生成都需要先安装 Chromium。

```sh
npx playwright install chromium
```

Linux 若缺少系统库，可使用 `npx playwright install --with-deps chromium`（安装系统依赖可能需要管理员权限）。常用命令：

| 命令              | 用途                                  |
| ----------------- | ------------------------------------- |
| `npm run lint`    | Prettier 格式检查，不改写文件         |
| `npm run check`   | Astro / TypeScript 诊断               |
| `npm run build`   | 生成静态站点到 `dist/`                |
| `npm test`        | Playwright 桌面及移动端 Chromium 测试 |
| `npm run preview` | 本地预览已构建产物                    |
| `npm run format`  | 格式化仓库；提交前检查改动范围        |

推荐验证顺序：

```sh
npm run lint
npm run check
npm run build
npm test
```

`npm test` 使用两个独立预览：

- `http://127.0.0.1:4322` 服务正式构建 `dist/`，检查真实文章可访问且不含测试文章。测试不会自动重建正式产物，修改代码或文章后须先运行 `npm run build`。本地可复用已有预览服务，CI 不复用。
- `http://127.0.0.1:4323` 每次使用 `tests/fixtures/src/content/blog/` 中的独立样例重新构建并启动。页面、内容 schema 和发布逻辑仍来自真实源码；产物和缓存分别写入 `dist-test/`、`.astro-test/`，不改写正式文章或 `dist/`。草稿隔离、日期排序、搜索和目录测试不得依赖真实文章的标题、正文或发布状态。

部署仅上传 `dist/`。失败截图和 trace 位于 `test-results/`。

## GitHub Pages 工作流

`.github/workflows/deploy.yml` 在向 `main` 推送、向 `main` 提交 PR 或手动触发时运行：`npm ci` → 格式检查 → 类型检查 → 构建 → 安装 Chromium → 浏览器测试。

只有 **`main` 分支的非 PR 运行**会在全部检查通过后上传 `dist/` 并部署到原有 GitHub Pages 目标。PR（包括 fork PR）只做验证，不获得 Pages 写入或 OIDC 权限。全局权限仅为 `contents: read`，部署 job 单独获得 `pages: write` 和 `id-token: write`。失败时保留 Playwright 测试产物供排查。

仓库的 Pages Source 应继续使用 **GitHub Actions**。工作流源文件和本地检查不能证明远端部署或管理后台认证成功，需分别查看实际 Actions 运行和线上结果。
