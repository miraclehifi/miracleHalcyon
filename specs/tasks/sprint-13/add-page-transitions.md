# 任务：页面切换过渡

**Sprint**: 13 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-10）
**来源**: US-01 BH-10；规格 reader-shell.md"页面切换"、design-tokens.md"过渡"

## 变更点

- `src/styles/page-transition.css`（新增）：`@view-transition { navigation: auto; }`；root 淡出 / 上移淡入关键帧、`site-header` 交叉淡化；减弱动效时只交叉淡化；全部选择器排除主题切换期间（`html:not([data-theme-vt])`）
- `src/layouts/BaseLayout.astro`：新增 `head` 具名插槽
- `src/layouts/ReaderLayout.astro`：引入样式；head 内联脚本在 `pageswap` / `pagereveal` 时按顶栏是否在视口内设置 `view-transition-name`，结束后清除；`pageshow`（persisted）清除
- `src/components/reader/SiteHeader.astro`：加 `data-site-header` 钩子
- `src/components/reader/MediaPage.astro`：`pageTransition={false}`（书影音页不参与）；`@view-transition` 声明改由 `ReaderLayout` 按页内联输出

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | E2E | TC-US01-10 点顶栏换页与后退：新页带过渡、顶栏命名为 `site-header` 且结束后清除、root 关键帧含 8px 位移 | `tests/e2e/reader-page-transition.spec.ts` |
| 2 | E2E | TC-US01-10 页底 `> cd ..`：旧页顶栏不在视口内时不命名 | 同上 |
| 3 | E2E | TC-US01-10 减弱动效：root 关键帧无 `transform` | 同上 |
| 4 | E2E | TC-US01-10 书影音页进出不过渡 | 同上 |
| 5 | E2E | TC-US01-10 主题切换期间顶栏不分层；后台页无 `@view-transition` 规则 | 同上 |

## 影响范围回归

- E2E `reader-theme`、`reader-shell`、`reader-navigation`（chromium + webkit）
- `npm run test:build`（读者页构建产物）
- `npm run lint`、`npm run check`

## 结果

- 测试清单：`reader-page-transition.spec.ts` 5 / 5，chromium + webkit 通过（webkit 重复 3 轮稳定）
- 实现中发现：Playwright WebKit 在跨文档过渡中渲染海报墙稳定崩溃（进入 / 退回 `/media`），逐项排除滤镜、3D、遮罩、图片、分类导航后确认由 `MediaPosterWall` 触发 → 书影音页不参与过渡（规格与 Backlog 已同步）
- 波及：`tests/e2e/reader-*` chromium + webkit 143 / 144，唯一失败为 webkit `[TC-US10-10] 灯箱中图片加载失败`（单独重复 6 次失败 1 次，页内连按方向键计数偶发，不经过站内换页，与本任务无关）；`npm run test:build` 19 / 19；`npm run check` 0 错误；改动文件 eslint 通过（全量 `npm run lint` 有 1 个 Sprint 12 遗留错误：`tests/unit/media/spotify.test.ts` 未使用的 `_url`）
- 视觉：Chromium 放慢 10 倍截帧——旧页淡出时顶栏不动，新页从下方上移淡入后落定
