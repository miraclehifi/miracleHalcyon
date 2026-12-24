# 读者端外壳与 404（Reader Shell）

**路由**: 读者端全部页面；404 为所有未匹配路径
**状态**: draft
**关联**: F-002 · US-01 · 设计稿 [admin.pen](../admin.pen) 05 / 06 / 07 / 08（顶栏、页脚、`> cd ..`）

## 页面用途

所有读者页共用的骨架：顶栏导航、主题切换、页脚、返回上一级入口；以及找不到页面时的 404。

## 顶栏 `SiteHeader`

| 项 | 桌面（≥ 768px） | 手机（< 768px） |
|----|----------------|----------------|
| 左 | 站点名"miracleHalcyon"（`font-body` 20px，链接 `/`） | 同左，18px |
| 右 | 文字项"文章""书影音"（14px，间距 24）+ 图标 摄影 / GitHub / RSS / 主题切换（`IconButton/Ghost`，图标 18px） | 图标 文章 / 书影音 / 摄影 / 主题切换（44×44）；GitHub、RSS 不显示 |
| 当前项 | `accent` + 字重 600，`aria-current="page"`；文章详情、标签页、`/posts/page/n` 高亮"文章"；首页、404 不高亮 | 当前图标 `accent` |
| 高度 / 边框 | 68px，下边框 `line` | 60px |

- 摄影、GitHub：`target="_blank" rel="noopener noreferrer"`，图标按钮的 `aria-label` 分别为"摄影（新标签页）""GitHub（新标签页）"
- 摄影站、GitHub 地址取自 `src/config/site.ts`；为空的项不渲染（不留空位）
- 书影音 `/media`、RSS `/rss.xml` 在 F-004 / F-005 上线前照常显示，点进去为 404（2026-10-15 作者决定）
- 读者端不出现任何 `/admin` 链接

### 主题切换

| 项 | 规则 |
|----|------|
| 两态 | 点击在亮 / 暗之间翻转（以当前实际配色为准）；`aria-label` 为"主题：亮色"或"主题：暗色"，表示当前实际配色 |
| 图标 | 固定为"半填充圆"（圆 + 竖线 + 右半三条斜线，24 视图框、描边 2、显示 18px），不随状态变化 |
| 扩散动画 | View Transitions：新主题以按钮中心为圆心圆形扩散至覆盖整页，400ms `ease-in-out`；clip-path 用百分比坐标；动画进行中再次点击忽略；只作用于本次切换，不影响其他过渡 |
| 降级 | 浏览器不支持 View Transitions，或 `prefers-reduced-motion: reduce` 时直接切换，无动画 |
| 存储 | `localStorage` 键 `theme`，值 `light` / `dark`；无值（含旧值 `system`）视为未选择；读写失败时只在本次会话生效 |
| 首屏 | `<head>` 内联脚本在样式前读取存储，设置 `<html data-theme>`（未选择时不设，交给 `light-dark()` 跟随 `prefers-color-scheme`），避免闪烁 |
| 跟随系统 | 从未点过切换时页面随系统切换实时变化，无需刷新，按钮名称同步；点过一次后固定为所选主题 |
| 后台 | 后台共用同一个存储键与内联脚本（后台无切换按钮，跟随读者端选择） |

> 已实现（Sprint 4，add-theme-toggle；2026-10-15 改两态 + 扩散动画，[animated-theme-toggle](../../backlog/animated-theme-toggle.md)）：`src/layouts/BaseLayout.astro` 内联脚本、`src/components/reader/ThemeToggle.astro`（原生脚本）、`src/lib/reader/theme-toggle.ts`、`src/styles/global.css`（过渡样式）。

## 页面切换

浏览器前进 / 后退等没有"加载幕布"（见下一节）的站内跳转，用浏览器原生跨文档 View Transitions 过渡，不引入客户端路由。减弱动效时点链接也走本节的交叉淡化。

| 项 | 规则 |
|----|------|
| 分层 | 顶栏单独一层（`view-transition-name: site-header`），其余内容为整页一层；页脚、`> cd ..` 随整页过渡 |
| 整页 | 旧页淡出 120ms `cubic-bezier(0.4, 0, 1, 1)`；新页延迟 90ms 后淡入并从下方 8px 上移到位，260ms `cubic-bezier(0.2, 0, 0, 1)`；总时长约 350ms |
| 顶栏 | 位置不动，新旧顶栏交叉淡化 200ms `ease`（只有当前项高亮变化可见） |
| 顶栏命名时机 | 只在换页时（旧页 `pageswap`、新页 `pagereveal`）且顶栏在视口内才命名，过渡结束或页面从往返缓存恢复后清除；顶栏不在视口内的一侧不命名，避免顶栏从屏幕外飞入 / 飞出，也不影响主题切换的扩散动画 |
| 减弱动效 | `prefers-reduced-motion: reduce` 时新旧页同时交叉淡化 200ms `ease`，无位移、无延迟 |
| 降级 | 不支持跨文档 View Transitions 的浏览器照常整页跳转 |
| 范围 | 只在读者端（`ReaderLayout`）启用；后台不启用；页内锚点（目录）不触发 |
| 书影音页不参与 | `/media`、`/media/{type}` 不声明过渡，进出都直接跳转：海报墙与分类导航已有入场动效，叠加整页淡入是重复动效；且 WebKit 在过渡中渲染海报墙会崩溃（2026-12-10 实测 Playwright WebKit） |
| 设计稿 | 画不出动画，不改设计稿 |

> 已实现（Sprint 13，add-page-transitions，[page-transitions](../../backlog/page-transitions.md)）：`src/styles/page-transition.css`、`src/layouts/ReaderLayout.astro`（`pageTransition` 属性、head 内联声明与脚本）、`src/components/reader/MediaPage.astro`（不参与）、`src/layouts/BaseLayout.astro`（`head` 插槽）。

## 加载幕布 `LoadingCurtain`

两层全屏幕布：前层 `bg` 底，正中一个 `LightBulb`（64×109）和下方"LOADING"（`font-mono` 12px、字距 0.3em、`ink-faint`）；后层 `accent` 底，铺灯泡轮廓花纹（`accent-ink` 22% 不透明）。

| 项 | 规则 |
|----|------|
| 盖上 | 点站内链接后从右侧滑入，后层先、前层晚 60ms，各 260ms `cubic-bezier(0.22, 1, 0.36, 1)`；320ms 后跳转，期间预取新页面 |
| 收走 | 新页面解析完立刻开始，不等图片、不等灯泡亮完：前层先、后层晚 100ms，各 500ms 向右滑出，左侧圆角 0 → 48px，曲线同上 |
| 灯泡 | 熄灭 → 闪两下 → 点亮，900ms；盖满后仍需等待超过 200ms 才出现，页面快时看不到 |
| 首次访问 | 本机第一次打开读者页时灯泡立即出现并完整点亮一遍再收走；记在 `localStorage` 键 `loading-seen` |
| 直接打开 / 刷新 | 首帧即盖住，解析完收走 |
| 不出现 | 浏览器前进 / 后退；书影音分类之间切换（保留水滴动效）；新标签页、外链、页内锚点；减弱动效；无 JS；打印 |
| 与页面切换的关系 | 出现幕布的跳转不再叠加 View Transitions |
| 兜底 | 脚本没有加载成功时 5 秒后自行收走；跳转 8 秒没有结果时收走，回到原页 |
| 无障碍 | 纯装饰，`aria-hidden`，不拦截点击 |
| 设计稿 | 画不出动画，不改设计稿 |

> 已实现（Sprint 16，add-loading-curtain，[loading-curtain](../../backlog/loading-curtain.md)）：`src/components/reader/LoadingCurtain.astro`、`loading-curtain.ts`（盖上、收走、兜底）、`src/styles/loading-curtain.css`、`bulb-pattern.svg`；`src/layouts/ReaderLayout.astro` 的 head 内联脚本决定首帧是否盖住。

## 页脚 `SiteFooter`

站点名、签名一句话、版权"© 2026 miracleHalcyon"、RSS / GitHub 文字链接；上边框 `line`，内边距 32px 0 48px。

## 返回上一级 `BackLink`

| 页面 | 显示 | 目标 |
|------|------|------|
| `/` | 不显示 | — |
| `/posts/:slug` | `> cd ..` | `/posts` |
| `/posts`、`/posts/page/n`、`/tags/:tag`、404 | `> cd ..` | `/` |

位置：主体内容最后、页脚之前，与正文左对齐；`font-mono` 14px `ink-muted`，悬停 `accent` + 底边线。是普通链接（不用 `history.back()`），无 JS 也可用。

## 404 页 `NotFound`（设计稿 08）

| 区域 | 内容 |
|------|------|
| 主体（居中，宽 640，上下留白 160 / 200） | "404"（`font-mono` 14px `ink-faint`）→ 标题"页面不存在"（`text-display`）→ 说明"这里没有你要找的内容：地址可能写错了，文章也可能已经撤回或删除。"（16px `ink-muted`）→ 链接"回首页"（`accent`）、"看看全部文章"（`ink-muted`） |
| 顶栏 / 页脚 | 同其他读者页；顶栏不高亮任何项 |

- HTTP 状态 404；静态构建产物为 `404.html`，未匹配路径由 Astro Cloudflare 适配器的错误页取回机制返回（无需配置 `not_found_handling`，ADR-007 验证结果⑤）
- `/admin/**` 不使用本页（仍按 F-001 规则跳转登录）

> 已实现（Sprint 4，add-reader-layout）：`src/layouts/ReaderLayout.astro`（`current`、`back`、`width`）、`src/components/reader/{SiteHeader,SiteNav,SiteFooter,BackLink,NotFound,GithubIcon}.astro`、`src/pages/404.astro`、`src/config/site.ts`（经 `normalizeSiteConfig`）。图标为 lucide-react 组件在 Astro 中静态渲染（不水合）；GitHub 标志用内联 SVG（lucide 1.x 无品牌图标）。主题切换交互见 add-theme-toggle。

## 页面状态

读者页都是构建时生成的静态页，没有加载中 / 接口错误态；数据为空的情况在各页面规格中定义。

## 响应式

断点 768px（与全站一致）。版心：首页 640、列表 896、详情三栏 1338（见各页面）。左右边距：桌面 50px，手机 20px。

## 变更历史

| 日期 | 变更 | 作者 |
|------|------|------|
| 2026-10-15 | 初始版本（F-002 design-ui） | miraclehifi |
| 2026-12-10 | 新增"页面切换"（[page-transitions](../../backlog/page-transitions.md)） | miraclehifi |
| 2026-12-24 | 新增"加载幕布"`LoadingCurtain`；"页面切换"只用于没有幕布的跳转（[loading-curtain](../../backlog/loading-curtain.md)） | miraclehifi |
