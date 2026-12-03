# 任务：实况标识只留图标

**Sprint**: 10 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-03）
**来源**: [Backlog: live-photo-icon](../../backlog/live-photo-icon.md)（作者追加：实况照片上不要文字，只有图标）；规格 [components.md](../../ui/components.md) `LiveBadge`、US-11 behaviors SC-LIVE-01

## 变更点

`LiveBadge`：
- 去掉 "LIVE" 文字
- 外形由胶囊改为圆形 24×24：图标 16（`size-4`），内边距 4（`p-1`）
- 加视觉隐藏文字"实况照片"（`sr-only`）；不用 `role="img"`：会混进图片列表，且 `getByRole("img", { name: "实况" })` 会同时匹配照片和标识（TC-US13-09 实测）；图标保持 `aria-hidden`
- 底色、模糊、播放中换 `overlay-ink` 底不变

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 未播放 / 播放中：标识无可见文字，读屏文字"实况照片"，无 `role`，内含 `live-photo` 图标 | `tests/unit/components/live-badge-icon.test.tsx` |

## 影响范围回归

- `tests/unit/components/live-badge.test.tsx`、`tests/unit/components/lightbox.test.tsx`
- E2E `live-photo-playback.spec.ts`、`reader-images.spec.ts`、`afilmory-photos.spec.ts`（chromium + webkit）
- `npm run lint`、`npm run check`
