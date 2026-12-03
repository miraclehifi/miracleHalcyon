# Sprint 10：实况照片专用图标

**状态**: completed（2026-12-03，未发布；任务 2 去掉 LIVE 文字为作者追加）
**创建**: 2026-12-03
**Feature**: F-001 文章写作（增量，[Backlog: live-photo-icon](../../backlog/live-photo-icon.md)）
**规划方式**: SDD-Lite（单一 UI 调整，无新 Domain、无架构变更、无数据 / 接口变更）

> 目标：实况照片的图标换成作者指定的专用图标（虚线外圈 + 实线中圈 + 圆点），读者端 `LiveBadge` 与编辑器工具栏实况开关统一使用。
> 粒度按 [`.claude/rules/tasks.md`](../../../.claude/rules/tasks.md)。测试执行：只跑本任务测试文件与直接波及的已有测试；E2E 补跑 chromium + webkit。

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [use-live-photo-icon](use-live-photo-icon.md) | 新增 `LivePhotoIcon` 并登记为 `live-photo`；`LiveBadge`、`EditorToolbar` 改用 | FRONTEND | 表现层 | — | completed |
| 2 | [icon-only-live-badge](icon-only-live-badge.md) | `LiveBadge` 去掉 "LIVE" 文字，只留图标（圆形，读屏名称"实况照片"） | FRONTEND | 表现层 | 1 | completed |

## DoD（Sprint 级）

- [x] 任务 completed，测试清单全部通过（`live-badge-icon` 2 / 2、`editor-toolbar-live` 2 / 2）
- [x] `npm run lint`、`npm run check` 通过；波及单测 39 / 39；E2E `live-photo-playback`、`reader-images`、`live-photo-upload` chromium + webkit 通过（并发跑时 4 个负载超时，串行重跑 7 / 7）
- [x] Backlog 验收条件勾选；admin.pen 同步记为待办（作者正在编辑设计稿）

任务 2：`live-badge-icon` 4 / 4；`tests/unit/components` 73 / 73；E2E `live-photo-playback`、`reader-images`、`afilmory-photos`、`reader-lightbox` chromium + webkit 53 / 53。首版用 `role="img"` 时 TC-US13-09（webkit）稳定失败：标识与照片同被 `getByRole("img", { name: "实况" })` 匹配，改为视觉隐藏文字。

**自审**：`LivePhotoIcon` 与 lucide 图标 props 兼容（`size` / `color` / `strokeWidth` / `absoluteStrokeWidth`），装饰性 `aria-hidden` 由调用方传入；图标表移除已无使用方的 `circle-dot-dashed`；无安全、数据、接口影响。
