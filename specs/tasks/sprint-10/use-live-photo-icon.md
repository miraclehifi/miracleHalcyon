# 任务：实况照片改用专用图标

**Sprint**: 10 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-03）
**来源**: [Backlog: live-photo-icon](../../backlog/live-photo-icon.md)；规格 [components.md](../../ui/components.md) `LiveBadge`、`EditorToolbar`

## 变更点

1. 新增 `src/components/ui/LivePhotoIcon.tsx`：
   - 复刻作者提供的 24×24 SVG：虚线外圈 r=9（`stroke-dasharray=".5 5"`、圆头），实线圈 r=5，圆点 r=1；描边宽 2
   - 描边改为 `currentColor`
   - props 与 lucide 图标一致：`size`（默认 24）、`className`、其余 SVG 属性透传
   - 带 `data-icon="live-photo"`
2. `src/components/ui/icons.ts`：登记 `"live-photo": LivePhotoIcon`（满足 `LucideIcon` 约束）
3. `LiveBadge`：未播放和播放中都用 `LivePhotoIcon`，尺寸保持 `size-3.5`
4. `EditorToolbar`：实况开关的图标改为 `live-photo`

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | `LiveBadge` 未播放、播放中都渲染 `svg[data-icon="live-photo"]`，`aria-hidden`，描边 `currentColor`，不再出现 lucide 的 circle-dot 图标 | `tests/unit/components/live-badge-icon.test.tsx`（新增） |
| 2 | 单元 | 工具栏实况开关内渲染 `svg[data-icon="live-photo"]`，开关行为不变（UT-163） | `tests/unit/admin/editor-toolbar-live.test.tsx` |

## 影响范围回归

- `tests/unit/components/live-badge.test.tsx`（播放层）
- E2E `live-photo-playback.spec.ts`、`reader-images.spec.ts`（chromium + webkit）
- `npm run lint`、`npm run check`
