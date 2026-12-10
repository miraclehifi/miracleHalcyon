# Sprint 13：读者端页面切换过渡

**状态**: completed（2026-12-10，已发布 a030d78c，待 code-review）
**创建**: 2026-12-10
**Feature**: F-002 博客首页与阅读（增量 US-01 BH-10，[Backlog: page-transitions](../../backlog/page-transitions.md)）
**规划方式**: SDD-Lite 增量（Story / Behaviors / 验收 / 页面规格已更新；无新 Domain、无架构变更）

> 目标：读者端站内换页有连贯过渡——顶栏不动，主体旧页淡出、新页上移淡入。
> 粒度按 [`.claude/rules/tasks.md`](../../../.claude/rules/tasks.md)。测试执行：只跑本任务测试文件与直接波及的已有测试；E2E 补跑 chromium + webkit。

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [add-page-transitions](add-page-transitions.md) | 跨文档 View Transitions：页面切换过渡与顶栏分层 | FRONTEND | 表现层 | — | completed |

## DoD（Sprint 级）

- [x] 任务全部 completed，测试清单全部通过
- [x] `npm run lint`、`npm run check` 通过；波及的 E2E（chromium + webkit）通过
- [x] Backlog 验收条件勾选
