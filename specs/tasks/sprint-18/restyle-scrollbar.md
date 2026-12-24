# 任务：全站滚动条改为圆角细滑块

**Sprint**: 18 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed
**来源**: [scrollbar-style](../../backlog/scrollbar-style.md)；US-01 BH-11；规格 design-tokens.md"滚动条"

## 变更点

- `src/styles/global.css`：`base` 层新增滚动条样式，组件自带的样式仍可覆盖

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | E2E | TC-US01-11 滚动条宽度与滑块颜色随主题变化；触屏设备不改 | `tests/e2e/reader-shell.spec.ts` |

## 影响范围回归

- E2E `reader-shell`、`reader-theme`、`reader-lightbox`（打开时补偿滚动条宽度）；`npm run check`、改动文件 lint
