# 任务：翻开海报时铺封面背景

**Sprint**: 19 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-24）
**来源**: [media-time-rail-backdrop](../../backlog/media-time-rail-backdrop.md)；US-03 BH-25；规格 reader-media.md"封面背景"

## 变更点

- 新增 `src/components/reader/MediaBackdrop.tsx`：固定在内容下面的模糊封面，换图时交叉淡化
- `MediaPosterWall` 把翻开条目的封面传给它；`MediaTimeHeading` 在有背景时改为透明 / 半透明底
- `global.css` 新增 `[data-media-backdrop]` 样式，有背景时 `ink-faint` 改用 `ink-muted`

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 翻开显示该封面，换一张时旧图淡出后移除，翻回后全部移除；无封面不渲染 | `tests/unit/reader/media-backdrop.test.tsx` |
| 2 | E2E | TC-US03-26 | `tests/e2e/reader-media.spec.ts` |

## 影响范围回归

- 单元 `media-poster-wall`；E2E `reader-media`；`npm run test:build`
