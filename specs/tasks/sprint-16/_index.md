# Sprint 16：读者端加载幕布

**状态**: completed（2026-12-24 发布 711adcbd，当天按作者要求撤回，不再 code-review）
**创建**: 2026-12-24
**Feature**: F-002 博客首页与阅读（增量 US-01 BH-10、BH-11，[Backlog: loading-curtain](../../backlog/loading-curtain.md)）
**规划方式**: SDD-Lite 增量（Story / Behaviors / 验收 / 页面规格已更新；无新 Domain、无架构变更）

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [add-loading-curtain](add-loading-curtain.md) | 加载幕布：盖上、灯泡点亮、准备好即收走 | FRONTEND | 表现层 | — | completed |

## DoD（Sprint 级）

- [x] 任务 completed，测试清单全部通过
- [x] `npm run lint`、`npm run check` 通过；波及的 E2E（chromium + webkit）通过（灯箱 WebKit 偶发失败与本次无关，见任务"结果"）
- [x] Backlog 验收条件勾选
