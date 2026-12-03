# 实况照片换用专用图标

| 字段 | 值 |
|------|-----|
| 状态 | done（2026-12-03，已发布：版本 a2603fca） |
| 类型 | UI 调整 |
| 优先级 | P3-Low |
| 来源 | 作者（2026-12-03） |
| 日期 | 2026-12-03 |
| 创建者 | miraclehifi |
| Feature | F-001 文章写作（增量） |
| Sprint | [Sprint 10](../tasks/sprint-10/_index.md) |

## 描述

实况照片的图标从 lucide 的 `circle-dot-dashed` / `circle-dot` 换成作者指定的专用图标：

- 虚线外圈
- 实线中圈（r=5）
- 实心圆点（r=1）

作者提供的 SVG 是黑色描边，代码里改为 `currentColor`，以便跟随所在位置的文字色。

追加（作者 2026-12-03）：实况标识上不要文字，只有图标。`LiveBadge` 去掉 "LIVE"，改为圆形图标标识，读屏名称"实况照片"。

## 影响范围

| 位置 | 现状 | 改为 |
|------|------|------|
| 读者端 `LiveBadge`（文章图片、组图网格、手风琴、灯箱、DepthCarousel） | 未播放 `CircleDotDashed`，播放中 `CircleDot` | 两种状态都用新图标，播放状态仍靠底色区分 |
| 编辑器工具栏"实况照片"开关（`EditorToolbar`） | `IconButton icon="circle-dot-dashed"` | `icon="live-photo"` |

不涉及：数据、接口、Markdown 语法、播放逻辑。`SaveIndicator` 的 `circle-dot`（未保存）不是实况，不改。

## 实施方案

- 新增 `LivePhotoIcon`（`src/components/ui/LivePhotoIcon.tsx`）：props 与 lucide 图标一致（`size`、`className`、其余 SVG 属性），描边 `currentColor`
- 在 `ICONS` 中登记为 `"live-photo"`，供 `IconButton` 使用
- 改用新图标：`LiveBadge`、`EditorToolbar`

## 验收条件

- [x] `LiveBadge` 未播放、播放中都显示新图标（`svg[data-icon="live-photo"]`），颜色跟随文字色
- [x] 工具栏"实况照片"开关显示新图标，开关行为不变（UT-163 仍通过）
- [x] `LiveBadge` 不显示任何文字，只有图标；圆形；读屏读视觉隐藏的"实况照片"（不用 `role="img"`）；播放中仍换底色
- [x] 设计稿 admin.pen 同步（2026-12-03）：组件区新增 `LivePhotoIcon`（.pen 无虚线描边，外圈用 10 个小圆点表示）；`LiveBadge` / `LiveBadge/Playing` 改为 24×24 圆形只留图标；`IconButton/Ghost/Checked`、`EditorToolbar`、`EditorToolbar/Mobile` 实况开关改用该图标

知识去向：图标规格 → components.md `LiveBadge`、`EditorToolbar`；实现 → `src/components/ui/LivePhotoIcon.tsx`（登记为 `live-photo`）

## 估算

- **规模**: XS（1 个任务）
