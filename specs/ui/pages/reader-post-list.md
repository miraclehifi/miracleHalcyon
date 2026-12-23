# 文章列表与标签页（Reader Post List）

**路由**: `/posts`、`/posts/page/:n`（n ≥ 2）、`/tags/:tag`、`/tags/:tag/page/:n`
**状态**: draft
**关联**: F-002 · US-04、US-05 · 设计稿 [admin.pen](../admin.pen) 07 / 07b / 07c / 07d / 07m · 外壳见 [reader-shell.md](reader-shell.md)

## 页面用途

按发布时间浏览全部已发布文章，或只看某个标签的文章。两个路由同一版式，只有页头不同。

## 入口与出口

| 从哪来 | 去哪里 |
|--------|--------|
| 顶栏"文章"、详情页 `> cd ..`、404"看看全部文章" | 卡片 → `/posts/:slug` |
| 卡片 / 详情页 / 标签索引中的标签 | 标签 → `/tags/:tag` |
| — | 分页 → 同路由的其他页；`> cd ..` → `/` |

## 布局

主体居中，宽 896px（手机左右 20px），上留白 56px，块间距 32px：

1. **页头 `PostsHeader`**：
   - `/posts`：标题"文章"（`text-display`，手机 `text-title`）+ 右侧"{N} 篇文章"（14px `ink-faint`，`tabular-nums`）
   - `/tags/:tag`：标题"#{标签显示名}" + "{N} 篇文章"；标题下一行"全部文章"链接回 `/posts`（13px `ink-muted`）
2. **标签索引 `TagIndex`**（只在 `/posts` 第 1 页）：小标题"按标签浏览"（13px `ink-faint`）+ 全部已发布标签的 `TagChip`（`# 名称 · 篇数`），按篇数降序、名称升序，换行排列，间距 8
3. **文章卡片列表 `PostCardList`**：每页 20 张 `PostCard`，间距 20；底层 AnimatedList 入场（见 [components.md](../components.md)"列表动效参数"）
4. **分页 `Pagination`**：左"第 21–40 篇，共 41 篇"，右"上一页 1 2 3 下一页"；只有 1 页时不显示
5. `> cd ..`

> 已实现（Sprint 4，add-post-list-page）：`src/pages/posts/index.astro`、`posts/page/[page].astro`、`src/components/reader/{PostListView,PostsHeader}.astro`、`PostCardList.tsx`（React 岛 `client:visible`）、`PostCard.tsx`；`Pagination` 在 SSR 中静态输出（不水合）。正文截取摘要（`excerptOf`）、封面、手机布局已实现（add-post-card-details）。

## 文章卡片 `PostCard`

| 区域 | 桌面 | 手机（`PostCard/Mobile`） |
|------|------|-----------------------|
| 外框 | 1px 实线 `line-strong`，直角，底透明，内边距 22 20，行距 14 | 同左 |
| 四角标记 | 11×11 十字，1px 线，`ink-faint`，中心压在边框角上；纯装饰，`aria-hidden` | 同左 |
| 标题 | 20px 600，最多 2 行 | 18px，与封面同行 |
| 日期 | 标题右侧，12px `font-mono` `ink-faint`（`yyyy-MM-dd`，`time[datetime]`） | 同左；有封面时在标题下方 |
| 摘要 | 14px `ink-muted`，最多 3 行；为空时不渲染 | 在标题 / 封面下方 |
| 标签 | `#标签` 直角色块：12px `font-mono` `ink-muted`，底 `surface-sunken`，内边距 3 10，间距 7；链接，悬停文字变 `ink`；没有标签时不渲染 | 同左 |
| 封面 | 右侧 128×128，直角，`object-fit: cover`，`alt=""`、`loading="lazy"`；无封面不渲染、文字占满 | 72×72 |

- **摘要**：`summary` 非空用 `summary`；否则取正文渲染后的纯文本（去掉标题符号、强调符号、图片、代码块、HTML），前 120 字，截断处加"…"
- **结构**：`<article>`；标题是 `<a href="/posts/:slug">`，用伪元素把可点区域扩到整卡；标签链接叠在伪元素之上，不嵌套在标题链接里；Tab 顺序"标题 → 各标签"
- **悬停**（`PostCard/Hover`，只在 `(hover: hover)` 下）：底色叠 6% `accent`、整卡上移 3px，0.25s ease；键盘焦点在卡片内时同样触发；同一时间只有一张（AnimatedList 选中行）。减弱动效时不移动，只变底色
- 样式来源：作者指定的 [mahialjaber.github.io](https://mahialjaber.github.io/) TOOLCHAIN 卡片（[post-card-blueprint](../../backlog/post-card-blueprint.md)）
- 草稿、已撤回文章不会出现在列表中

## 标签地址

`/tags/{tagSlug}`：标签名转小写，非字母数字的连续字符换成 `-`，去掉首尾 `-`（"C# 与 .NET/Core" → `/tags/c-与-net-core`）；不同标签得到同一地址时追加短哈希（ADR-007 验证结果④）。站内链接不带尾斜杠。大小写不同的写法合并为同一页，显示名取出现最多的写法（相同时取最早发布文章中的写法）。

> 已实现（Sprint 4，add-tag-pages）：`src/pages/tags/[tag]/index.astro`、`tags/[tag]/page/[page].astro`、`src/components/reader/TagIndex.astro`；卡片、标题区、标签页统一经 `readerModel(data).slugOf` 取地址。

## 两侧灯泡 `FallingBulbs`

> 设计稿 07b（滚动中）/ 07c（滚到底）/ 07d（1440 亮色），作者 2026-12-23 确认；[falling-bulbs](../../backlog/falling-bulbs.md)。只用于 `/posts` 与 `/posts/page/:n`，标签页不加。

| 项 | 规则 |
|----|------|
| 位置 | 正文左右两侧各一块，宽 =（视口宽 − 896）/ 2 − 16，灯泡不进入正文列 |
| 大小 | `LightBulb` 原尺寸 46×78，不缩放 |
| 数量 | 每侧约每 25px 宽 1 个，最多 20 个（1920 宽约 20 个，1440 宽 10 个），堆高约 140–180px |
| 下落 | 从视口上沿外落下，带随机角度和轻微旋转，互相碰撞后堆住；已掉数量随滚动进度增加，滚到底前掉完，往回滚数量不减；页面不足一屏、无法滚动时打开就落下 |
| 位置固定 | 灯泡堆一直在视口底部，滚到页脚也不上移；视口 ≥ 1328px 时页脚文字收进 896px 正文列，与灯泡不重叠 |
| 再次滚动 | 每次滚动（向上或向下）把落定的灯泡弹起约 60–250px，再碰撞落回；还在空中的不重复弹，停止滚动后落定 |
| 点击 | 点灯泡变成 `LightBulb/Broken`（07c 左上角一个）并熄灭：玻璃为页面底色，只有灯丝保留主题色；不掉碎片。连锁：图形中心相距 70px 内的灯泡各有 55% 机会跟着碎，每层间隔 90ms（1920 宽约点 12 下全碎） |
| 全部打碎 | 停电彩蛋，见下 |
| 不显示 | 单侧宽不足 200px（视口窄于 1328px）时不渲染，也不加载物理引擎 |
| 减弱动效 | 不下落，直接显示堆好的静态灯泡 |
| 无障碍 | 纯装饰，`aria-hidden`，不进 Tab 顺序；空白处不拦截点击 |

> 已实现（Sprint 14）：`src/components/reader/{FallingBulbs,LightBulb}.astro`、`falling-bulbs.ts`（数量、滚动、点击）、`bulb-physics.ts`（matter-js，动态加载）；放在 `ReaderLayout` 的 `before-footer` 插槽。

### 停电彩蛋 `BlackoutScene`

> 设计稿 07e；作者 2026-12-23 选定。两侧灯泡全部落下且全碎时触发。

| 阶段 | 表现 |
|------|------|
| 停电（0–0.9s） | 全部灯丝闪两下后熄灭（每秒不超过 3 次） |
| 变暗（0.9–1.4s） | 整页盖 97% 黑（亮暗主题相同）；鼠标处半径 220px 的亮圈边缘渐隐，像手电筒；键盘聚焦时亮圈移到焦点处。停电层不拦截点击，链接照常可用 |
| 垂灯（1.6s 起） | 屏幕上方正中垂下一个亮着的灯泡（69×117，灯头朝上，带吊线和光晕），轻轻摇晃，下方等宽小字 `> lights --on`；指向它时手电筒收起 |
| 来电 | 点灯泡或按 Esc：光从灯泡处铺开 0.7s，碎灯泡清走，重新落下同样数量的彩色灯泡（8 色随机，玻璃 `bulb-glass-*` 配同名灯丝 `bulb-filament-*`，碎后灯丝仍为该色，暗色主题下改用同名玻璃色，避免融进背景） |
| 减弱动效 | 不闪、不垂落、不摇晃、不铺开，只淡入淡出 0.3s；彩色灯泡直接堆好 |
| 范围 | 只在当前页面有效，刷新后恢复蓝色；彩色灯泡再次全碎会再停电；停电时窗口缩到 1328px 以下则直接恢复 |

> 已实现（Sprint 14）：`src/components/reader/BlackoutScene.astro`、`blackout.ts`、`src/styles/blackout.css`。

## 页面状态

| 状态 | 表现 |
|------|------|
| 无已发布文章 | `/posts` 显示 `EmptyState`（图标 `feather`，标题"还没有文章"，说明"第一篇正在写。"）；无标签索引、无分页 |
| 页码超出 / `page/1` / 非数字 | 404（这些地址不生成） |
| 只在草稿中的标签 | 404（不生成） |

## 数据需求（构建时）

已发布文章摘要列表：`slug`、`title`、`summary`（或由正文派生的 `excerpt`）、`publishedAt`、`lastPublishedAt`、`tags`、`cover`。

## 变更历史

| 日期 | 变更 | 作者 |
|------|------|------|
| 2026-10-15 | 初始版本：06 先行稿中的标签入口与文章列表移到 `/posts`；标签页同版式 | miraclehifi |
| 2026-12-23 | `PostCard` 改为细线框 + 四角十字标记，日期移到标题右侧，标签改色块，悬停改为底色 + 上移 | miraclehifi |
| 2026-12-23 | 新增"两侧灯泡"`FallingBulbs`（设计稿 07b / 07c / 07d） | miraclehifi |
