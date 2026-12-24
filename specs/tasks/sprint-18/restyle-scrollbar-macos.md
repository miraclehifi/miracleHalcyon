# 任务：滚动条参考 macOS

**Sprint**: 18 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed
**来源**: 作者 2026-12-24；[scrollbar-style](../../backlog/scrollbar-style.md)；US-01 BH-11；规格 design-tokens.md"滚动条"

## 变更点

- 新增 `src/lib/scrollbar.ts`：监听滚动与鼠标位置，在滚动的元素上切换 `data-scrollbar`（`on` / `hover` / `fade`）；`BaseLayout.astro` 引入，读者端与后台共用
- `global.css` 滚动条样式改为按状态显示；`tokens.css` 新增 `scrollbar`
- `ec-config.ts` 关闭代码块自带的滚动条样式

## 实现说明

- 整页滚动条由 Chromium 取 `<body>` 上的伪元素样式来画，所以重置规则排除 `body`，让它继承 `<html>` 的状态；测试也读 `body`
- 代码块快照 `images-sample.html` 更新：只少了组件自带的滚动条样式

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 滚动浮出、停下淡出、连续滚动不提前消失 | `tests/unit/scrollbar.test.ts` |
| 2 | 单元 | 鼠标在滚动条上保持变粗，移开或离开窗口后淡出；内容区不触发 | `tests/unit/scrollbar.test.ts` |
| 3 | 单元 | 内部滚动区域只影响自己；触屏设备不启用 | `tests/unit/scrollbar.test.ts` |
| 4 | E2E | TC-US01-11（改写） | `tests/e2e/reader-shell.spec.ts` |

## 影响范围回归

- 单元 `tokens`、`tests/unit/markdown`；`npm run test:build`（读者页新增脚本，仍不加载 React）
- E2E `reader-shell`、`reader-theme`、`reader-lightbox`；`npm run check`、改动文件 lint
