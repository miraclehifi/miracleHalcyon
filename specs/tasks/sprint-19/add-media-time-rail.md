# 任务：左侧时间导航

**Sprint**: 19 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-24）
**来源**: [media-time-rail-backdrop](../../backlog/media-time-rail-backdrop.md)；US-03 BH-24；规格 reader-media.md"时间导航"

## 变更点

- 新增 `src/lib/reader/time-rail.ts`：由分段生成圆点，超过 12 个时按年代合并
- 新增 `src/components/reader/MediaTimeRail.tsx`；`MediaPosterWall` 在分段时渲染，并给每段加 `data-time-section`
- `global.css` 新增圆点颜色

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 段数不超过上限时一段一个；超过时合并更早的年份并写实际范围，"未知年份"保留 | `tests/unit/reader/time-rail.test.ts` |
| 2 | 单元 | 只在分段且不少于 2 段时渲染，切换依据后圆点随之更新 | `tests/unit/reader/media-poster-wall.test.tsx` |
| 3 | E2E | TC-US03-25 | `tests/e2e/reader-media.spec.ts` |

## 影响范围回归

- 单元 `shelf-time`、`media-poster-wall`；E2E `reader-media`
