# Sprint 20：季节 / 天气 / 昼夜切换开关

**状态**: completed（2026-12-24，随 Sprint 21 发布，待 code-review）
**创建**: 2026-12-24
**Feature**: F-002 博客首页与阅读（增量 US-01 BH-12、BH-13，[Backlog: season-weather-switch](../../backlog/season-weather-switch.md)）
**规划方式**: SDD-Lite 增量（无新 Domain、无架构变更、无新依赖）

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [add-ambience-switch](add-ambience-switch.md) | 页脚的季节 / 天气 / 昼夜切换 | FRONTEND | 表现层 | — | completed |

## DoD（Sprint 级）

- [x] 任务 completed，测试清单全部通过
- [x] `npm run check` 通过、改动文件无 lint 报错；单元 18 条、E2E `reader-ambience`（chromium + webkit）、波及的读者端 E2E 与 `test:build` 19/19 通过；全量回归未做
- [x] Backlog 验收条件勾选
