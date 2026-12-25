# 任务：舞台、四边淡色、夜色与暖光

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-02、BH-03、BH-05、BH-06

## 变更点

- 新增 `SeasonScene.astro`、`scene/types.ts`（公共接口）、`scene/stage.ts`、`scene/light.ts`、`src/styles/season.css`
- `index.astro`、`posts/[slug].astro` 引入；`ambience.ts` 的 `SEASON_STEP_MS` 调到 1400

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 活动度：操作后 8 秒内为 1，再 2 秒降到 0；首页恒为 1 | `tests/unit/reader/scene-stage.test.ts` |
| 2 | E2E | TC-US11-01、03、05、06 | `tests/e2e/reader-season-scene.spec.ts` |
