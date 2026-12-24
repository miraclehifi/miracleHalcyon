# Sprint 17：文章详情页两侧树枝

**状态**: completed（2026-12-24，待作者确认、code-review、发布）
**创建**: 2026-12-24
**Feature**: F-002 博客首页与阅读（增量 US-08 BH-10–14，[Backlog: growing-branches](../../backlog/growing-branches.md)）
**规划方式**: SDD-Lite 增量（设计稿、Story / Behaviors / 验收 / 页面规格已更新；无新 Domain、无架构变更、无新依赖）

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [add-growing-branches](add-growing-branches.md) | 树枝生长、叶子随阅读进度长出、鼠标互动 | FRONTEND | 表现层 | — | completed |
| 2 | [drop-leaves-on-click](drop-leaves-on-click.md) | 点击两侧空白处落叶，落完重新长出 | FRONTEND | 表现层 | 1 | completed |
| 3 | [sway-branches-on-scroll](sway-branches-on-scroll.md) | 滚动时枝条弯曲、停下后回弹 | FRONTEND | 表现层 | 1 | completed |

## DoD（Sprint 级）

- [x] 任务 completed，测试清单全部通过
- [x] `npm run lint`、`npm run check` 通过；波及的 E2E（chromium + webkit）通过
- [ ] 作者在本地服务上确认交互
