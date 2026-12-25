# 任务：页脚的季节 / 天气 / 昼夜切换

**Sprint**: 20 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed
**来源**: [season-weather-switch](../../backlog/season-weather-switch.md)；US-01 BH-12、BH-13；规格 [reader-shell.md](../../ui/pages/reader-shell.md)"季节与天气"

## 变更点

- 新增 `src/lib/reader/ambience.ts`：状态、记忆、逐季前进、`ambiencechange` 事件；其中 `resolveAmbience` 同时作为首屏内联脚本
- 新增 `src/components/reader/AmbienceSwitch.astro` + `ambience-switch.ts`：页脚入口与面板；`SiteFooter.astro` 引入
- `ReaderLayout.astro`：head 内联 `resolveAmbience`
- `theme-toggle.ts`：`switchScheme` 供面板共用（可传 `null` 回到跟随系统），配色变化时发 `ambiencechange`

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 自动值：月份 → 季节（按北京时间）、同一天天气相同；手动选择优先；存储不可用时用自动值 | `tests/unit/reader/ambience.test.ts` |
| 2 | 单元 | 逐季前进：连续点击、回到自动不跳季；减弱动效时不停留；事件带维度与前后值 | `tests/unit/reader/ambience.test.ts` |
| 3 | 单元 | 主题：回到跟随系统、配色变化发事件 | `tests/unit/reader/theme-toggle.test.ts` |
| 4 | E2E | TC-US01-12 切换、同步、记忆、首屏 | `tests/e2e/reader-ambience.spec.ts` |
| 5 | E2E | TC-US01-13 键盘、Esc、手机点击区、后台没有 | `tests/e2e/reader-ambience.spec.ts` |

## 影响范围回归

- 单元 `tests/unit/reader/theme-toggle.test.ts`；`npm run test:build`（首页仍不加载 React）
- E2E `reader-theme`、`reader-shell`、`reader-falling-bulbs`（页脚位置）；`npm run lint`、`npm run check`
