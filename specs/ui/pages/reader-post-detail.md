# 文章详情（Reader Post Detail）

**路由**: `/posts/:slug`
**状态**: draft
**关联**: F-002 · US-07、US-08、US-09、US-10 · 设计稿 [admin.pen](../admin.pen) 05 / 05m / 05m-b · 外壳见 [reader-shell.md](reader-shell.md) · 参考 [Innei 手记页](https://innei.in/notes/2026/8/24/midnight-memo-love-freedom-future)

## 页面用途

舒适地读完一篇文章：排版像纸质读物，长文能看到进度、跳章节，读完能去相关或相邻的文章，图片能放大看。

## 入口与出口

| 从哪来 | 去哪里 |
|--------|--------|
| `/posts`、标签页卡片；同标签文章；上一篇 / 下一篇；写文章页 slug 提示 | 标签 → `/tags/:tag`；同标签文章、上一篇 / 下一篇 → 其他详情；`> cd ..` → `/posts` |

## 布局（桌面 ≥ 1280px）

```
┌ SiteHeader ───────────────────────────────────────────────────────────┐
│  TagPostsNav 190 │ Paper 840（内容 750）                │ TOC 220      │
│  同标签文章       │ ArticleHeader                       │ 已读 38%      │
│  · 标题           │ ArticleContent                      │ ───────       │
│    #标签          │ PostPager                           │ 目录          │
│  …               │                                     │（sticky）     │
├ > cd .. ──────────────────────────────────────────────────────────────┤
└ SiteFooter ───────────────────────────────────────────────────────────┘
```

- 三栏间距 44，总宽 1338，居中；Body 内边距 32 50 72
- 左栏、右栏 `position: sticky; top: 24px`（各自超出视口时内部不滚动，只取前 8 篇 / 目录本身不长）
- 没有同标签文章时不渲染左栏，纸张与右栏整体居中

### 纸张 `Paper`

1px `line` 边框，圆角 8，内边距 56 45 48，底 `bg`；纵向块间距 40。`--article-bleed` = 45px（宽图向两侧扩出到纸张边缘）。

### 标题区 `ArticleHeader`

| 项 | 规则 |
|----|------|
| 标题 | `h1`，`font-prose-heading` 32px 700，行高 1.3 |
| 元信息 | `font-prose` 13px 斜体 `ink-faint`：发布日期"2026年10月8日 星期四"（`time[datetime=yyyy-MM-dd]`）· 约 N 字 · 阅读 M 分钟 · 更新于 2026年10月12日（仅当 `lastPublishedAt` 的日期晚于发布日期） |
| 标签 | 右侧 `TagChip` 链接到标签页 |
| 字数 | 正文纯文本字符数（中文按字、英文按词），向上取整到百位显示"约 3,200 字"；阅读时长 = 字数 / 300，至少 1 分钟 |

> 已实现（Sprint 4，add-article-page）：`src/pages/posts/[slug].astro`、`src/components/reader/ArticleHeader.astro`（`TagChip` 链接形态）、`ArticleContent.astro`；纸张、标题区、h1 降级与标题 id。

### 正文 `ArticleContent`

渲染与写文章页预览同一实现（`renderMarkdown`，构建时执行）。正文中 Markdown 的 `#`（h1）降为 h2 显示，保证页面只有一个 h1。

| 项 | 规则 |
|----|------|
| 字体 | 正文 `font-prose` 16px，行高 1.8，字间距 0.14px；h2–h4 `font-prose-heading` 700（24 / 20 / 16） |
| 段首缩进 | 正文直接子级 `p` 首行缩进 2em；列表、引用内段落、代码块、图片 `figure`、表格不缩进 |
| 首字下沉 | 仅当正文第一个元素是 `p` 时，对其首字：2.4 倍字号、左浮动、`font-prose-heading`；首段以图片 / 代码 / 标题开头时不下沉（构建时给该段加 `data-dropcap`） |
| 引用 | 左侧 2px `line-strong`，内边距左 20；`::before` 装饰大号"“"（`ink-faint`，`aria-hidden`）；最后一段以"— "或"—— "开头且引用不止一段时，该段渲染为 `<footer>` 署名，右对齐、`ink-muted`、不缩进 |
| 链接 | 正文链接默认同正文色 + 1px `line-strong` 底边，悬停 `accent`；外链 `rel="noopener"` |
| 歌曲卡片 | 独占一段的 Spotify 歌曲链接（写法见 [ADR-012](../../engineering/features/F-001-文章写作/architecture/adr/ADR-012-spotify-music-card.md)）显示为 `MusicCard`，上下与段落间距相同、不缩进；整卡链接到歌曲页，读屏名称"歌名 - 歌手（Spotify）"；不在页面里播放（US-14） |
| 标题锚点 | h2 / h3 带 `id`（与目录一致），`scroll-margin-top: 24px` |
| 代码块 | Expressive Code，亮 / 暗两套主题随 `data-theme` 切换，无需刷新 |

> 已实现（Sprint 4，add-article-typography）：段首缩进、首字下沉、标题 `scroll-margin-top` 在 `global.css` 的 `.article-content`；引用装饰引号与署名在 `.prose`（预览同步）；署名由 markdown 插件 `rehypeQuoteAttribution` 输出。

### 文末 `PostPager`

纸张内最后一块，上边框 `line`：左"← 上一篇"+ 标题（更早发布），右"下一篇 →"+ 标题（更新发布），16px；缺一侧时该侧留空；两侧都没有时不渲染。`nav aria-label="上一篇 / 下一篇"`。

### 右栏 `TableOfContents`

| 项 | 规则 |
|----|------|
| 进度 | "已读 N%"（13px `ink-faint`，`tabular-nums`）+ 2px 进度条（底 `line`，填充 `accent`）；`role="progressbar" aria-label="阅读进度"`；0% = 正文顶部到达视口顶部之前，100% = 正文底部进入视口 |
| 目录 | h2（14px `ink-muted`）、h3（13px `ink-faint`，左缩进 14）；`nav aria-label="目录"` |
| 当前项 | 最后一个越过阅读线（视口上方 30%）的标题；`accent` 600，`aria-current="true"` |
| 点击 | 平滑滚动到标题并 `replaceState` 更新 `#锚点`；减弱动效时直接跳转 |
| 无目录 | 正文没有 h2 / h3 时只显示进度 |

### 左栏 `TagPostsNav`

小标题"同标签文章"（13px `ink-faint`）；每项：标题（14px `ink-muted`，最多 2 行）+ 下方 `#标签`（12px `font-mono` `ink-faint`，只列与本文共享的标签）；最多 8 篇，按共享标签数降序、发布时间降序；不含本文。悬停标题 `accent`。

> 已实现（Sprint 4，add-reading-progress-toc）：`src/components/reader/TableOfContents.astro`、`ReadingProgress.astro`、`TocDrawer.astro`（原生 `<dialog>`）、`reading.ts`（`progressOf`、`currentHeading`、`bindTocLinks`、`bindReading`、`bindTocDrawer`）；`ReaderLayout` 新增 `before-main` 插槽放进度细条。

### 两侧树枝 `GrowingBranches`

> 自 Sprint 21 起属于 [季节画面](season-scenes.md)：叶形、颜色、数量与点击落下的东西随季节变化，夜里由暖光照亮；本节的叶子数量与颜色是总开关关闭时的样子，生长、避让、摇摆规则始终适用。

设计稿 05b（刚打开）/ 05c（读完，暗色）/ 05d（1440）。纯装饰，整层 `aria-hidden`、不拦截点击（点击由页面监听），固定在视口、位于内容下方；页脚与 `> cd ..` 用页面底色盖住它。

| 项 | 规则 |
|----|------|
| 出现条件 | 视口 ≥ 1280；某一侧纸张外的空白不足 140px 时该侧不画 |
| 形状 | 每侧两根主枝，分别从屏幕边缘的约 90% 和 50% 高度长出，最多再分两级；枝条走连续的柔和 S 形，分枝先顺着主枝滑出再弯开，没有折角（作者 2026-12-24 要求）；由文章地址决定，同一篇每次相同；右侧镜像 |
| 避让 | 不进入纸张；遇到同标签文章、进度与目录的文字区（四周留 24px）就停 |
| 生长 | 打开文章即开始，每秒约 150px，分枝在主枝长到该处后才开始，全部约 4 秒 |
| 叶子 | 长 11–19px，三种淡绿随机；枝条长到该处后先长约 30%，其余随阅读进度长出，读完全部长满；往回滚不收回；每片 0.9 秒从叶柄处展开，同一批依次错开 |
| 鼠标 | 经过时 70px 内未长出的叶子提前长出，已长出的晃一下（0.9 秒） |
| 滚动摇摆 | 滚动速度当作风：向下滚枝条向上弯，反之向下；每根枝条是一根根部固定的弹性杆，横向的弯得多、竖直的弯得少，分枝比主枝软、荡得快；叶子随枝条转动并慢半拍；停下后来回荡几下，轻滚约 4 秒、快滚约 6 秒内静止，静止后不再逐帧计算。会碰到侧栏文字的方向减小幅度 |
| 点击落叶 | 点纸张以外的空白处：该侧 110px 内的叶子脱落，不足 6 片取最近的 6 片，最多 14 片；由近到远依次脱落，左右飘摆、翻转着落到视口底部并淡出，全高约 5 秒；周围留下的叶子晃一下；落地后 1–3 秒原处重新长出。点正文、链接、按钮、顶栏、页脚不触发 |
| 减弱动效 | 直接显示长满的样子，不晃动、不摇摆、不落叶 |
| 改变窗口大小 | 停下后重新排布，直接显示，已长出的比例不变 |
| 颜色 | [design-tokens.md](../design-tokens.md)"树枝装饰" |

## 手机 / 窄屏（< 1280px）

| 项 | 规则 |
|----|------|
| 栏 | 只保留纸张；< 768px 时纸张去边框、内边距 0 20 |
| 进度 | 顶栏下方 2px 进度条 `ReadingProgress/Bar`（sticky），不显示百分比文字 |
| 目录 | 右下角浮动按钮 `TocButton`（48×48 圆形，`surface` 底、`line-strong` 边、轻投影，图标 `list`，`aria-label="目录"`，距右 / 下 20px）；无目录时不显示 |
| 目录抽屉 `TocDrawer`（05m-b） | 底部抽屉，高最多 60vh，圆角 16 16 0 0，`surface` 底；顶部把手 + "目录"+"已读 N%"+ 关闭（44×44）；目录项高 44；`role="dialog" aria-modal="true" aria-label="目录"`；打开时焦点到当前章节项；Esc / 点遮罩 / 关闭 / 点目录项后关闭，焦点回 `TocButton`；遮罩 `scrim` 37% |
| 同标签文章 | 移到文末（`PostPager` 之前）：`TagPostsNav/Mobile`，上边框 `line`，每项高 44 |
| 灯箱 | `Lightbox/Mobile` |

768–1279px 的平板与手机同一规则，纸张保留边框、最宽 840 居中。

## 图片与灯箱（US-10）

- 正文图片由 `ArticleImage` / `ImageGallery` / `LiveBadge` 渲染（F-001 已实现），构建时输出带宽高比的结构，客户端水合后接管加载渐显与实况播放
- Afilmory 外链照片（F-001 US-13，[ADR-010](../../engineering/features/F-001-文章写作/architecture/adr/ADR-010-external-photo-storage.md)）：版式与本站图片相同；构建产物中 `img` 为缩略图，水合后进入视口换成主图，灯箱显示主图（复用已读取的）；实况只在浏览器能播放 HEVC 时可用。已实现（Sprint 8）
- 点击单图、网格单元格、手风琴已展开项（`onItemClick` / `onActiveClick`）打开 `Lightbox`，传入正文全部图片（按出现顺序）与当前下标；手风琴未展开项点击只展开
- 图片可聚焦（`button` 包裹，`aria-label="查看大图：{alt}"`），Enter 打开
- 加载失败的图片点击不打开灯箱（显示重试）
- `Lightbox`：`role="dialog" aria-modal="true" aria-label="图片查看"`；顶部左计数"3 / 12"（`overlay-ink-muted`）、右关闭 `OverlayButton`（48，手机 44）；底部居中图注；中间 DepthCarousel（参数见 [components.md](../components.md)"灯箱层叠参数"）；← / → 与左右箭头切换，首尾不循环、对应按钮 `disabled`；手机左右拖动切换、下滑超过 120px（或速度 > 0.5px/ms）关闭，不足回弹；打开时 `body` 锁定滚动（补偿滚动条宽度），焦点到关闭按钮并在灯箱内循环；关闭后焦点回到触发图片；当前图片加载失败显示"图片加载失败"+"重试"
- 只有 1 张图片时不显示左右按钮

> 已实现（Sprint 4，hydrate-article-images）：`src/components/reader/ArticleImagesIsland.tsx`（`client:idle`，仅含图片时渲染）+ `src/lib/reader/article-images.ts`（`collectArticleImages` 从静态 figure 读取数据并编号）；水合前的静态 figure / 组图由 `global.css` 的 `.article-content` 规则按最终版式占位。灯箱已实现（add-lightbox、refine-lightbox：实况播放、焦点循环、失败重试后焦点回关闭按钮、单张无切换按钮）。
- 预览（写文章页）不传点击回调，不打开灯箱

## 页面状态

| 状态 | 表现 |
|------|------|
| slug 不存在 / 草稿 / 已撤回 / 大小写不符 | 404（不生成该页） |
| 正文为空 | 不可能（发布时校验正文必填） |
| 无标签 | 不渲染标签与左栏 |
| JS 未加载 | 正文、图片（静态 `<img>`）、目录链接可用；进度、当前项高亮、灯箱、实况播放不可用 |

## 数据需求（构建时）

`PublishedPost`（`slug`、`title`、`summary`、`tags`、`publishedAt`、`lastPublishedAt`、`body`、`cover`）+ 全部已发布文章摘要（计算同标签文章与相邻文章）。

## 变更历史

| 日期 | 变更 | 作者 |
|------|------|------|
| 2026-10-15 | 初始版本：05 先行稿补左栏同标签文章、文末 `PostPager`、`> cd ..`、"更新于"；05m 目录改为浮动按钮 + 底部抽屉（05m-b），新增进度细条、文末同标签文章 | miraclehifi |
| 2026-12-03 | 正文新增"歌曲卡片"（`MusicCard`，[spotify-music-card](../../backlog/spotify-music-card.md)） | miraclehifi |
| 2026-12-24 | 新增"两侧树枝"（05b / 05c / 05d，[growing-branches](../../backlog/growing-branches.md)） | miraclehifi |
| 2026-12-24 | "两侧树枝"并入季节画面（[season-scenes](../../backlog/season-scenes.md)） | miraclehifi |
