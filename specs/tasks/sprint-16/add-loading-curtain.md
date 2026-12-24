# 任务：加载幕布

**Sprint**: 16 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-24）
**来源**: US-01 BH-10、BH-11；规格 reader-shell.md"加载幕布"

## 变更点

- `src/components/reader/LoadingCurtain.astro`、`loading-curtain.ts`、`src/styles/loading-curtain.css`、`src/styles/bulb-pattern.svg`（新增）
- `src/layouts/ReaderLayout.astro`：引入幕布；head 内联脚本在首帧前决定是否盖住
- `src/components/reader/FallingBulbs.astro`：不再输出 `LightBulb`（改由幕布输出，避免 id 重复）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 哪些点击触发幕布（站内链接触发；新标签页、修饰键、外链、锚点、后台、文件不触发） | `tests/unit/reader/loading-curtain.test.ts` |
| 2 | E2E | TC-US01-11 首次访问灯泡完整点亮后收走，再次打开不完整播 | `tests/e2e/reader-loading-curtain.spec.ts` |
| 3 | E2E | TC-US01-11 点链接盖上，新页面准备好即收走，不等灯泡 | 同上 |
| 4 | E2E | TC-US01-11 后退、减弱动效、书影音分类切换无幕布 | 同上 |
| 5 | E2E | TC-US01-11 脚本加载失败时自行收走 | 同上 |

## 影响范围回归

- E2E `reader-page-transition`（按新行为调整）、`reader-shell`、`reader-navigation`、`reader-theme`、`reader-falling-bulbs`、`reader-media`、`reader-post-list`、`reader-home`（chromium + webkit）
- `npm run test:build`、`npm run lint`、`npm run check`

## 结果

- 单元 3 / 3；`reader-loading-curtain` 6 / 6、`reader-page-transition` 5 / 5（chromium + webkit）
- 波及：全部 `tests/e2e/reader-*` 在构建产物上运行。chromium 85 / 86，webkit 82 / 85（另跳过 1）；失败都在 `reader-lightbox`：
  - TC-US10-12 登录失败：预览用了 4331 端口而 `SITE_ORIGIN` 是 4321，改正后两个浏览器都通过
  - TC-US10-04、TC-US10-09（webkit）偶发：对照实验中有幕布、无幕布各跑 10 次，都是冷启动后的头 2 次失败，与幕布无关
- `npm run check` 0 错误，改动文件 lint 通过
- 未跑全量回归
