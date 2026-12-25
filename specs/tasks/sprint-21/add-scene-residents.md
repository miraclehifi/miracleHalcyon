# 任务：四种动物与小影子

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-04

## 变更点

- 新增 `scene/SceneResidents.astro`（SVG 造型）、`scene/residents.ts`（选谁、站哪、反应）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 16 种组合各对应哪种居民与姿态 | `tests/unit/reader/scene-residents.test.ts` |
| 2 | 单元 | 受惊 / 被照到后离开与回来的时间；位置避开文字区 | 同上 |
