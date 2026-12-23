# Sprint 14：文章列表页两侧灯泡

**状态**: completed（2026-12-23，随提交发布，待 code-review）
**创建**: 2026-12-23
**Feature**: F-002 博客首页与阅读（增量 US-04 BH-11–14，[Backlog: falling-bulbs](../../backlog/falling-bulbs.md)）
**规划方式**: SDD-Lite 增量（Story / Behaviors / 验收 / 页面规格与设计稿已更新；无新 Domain、无架构变更）

> 目标：文章列表页向下滚动时，正文两侧落下蓝色灯泡并堆在底部，点一下会碎。
> 粒度按 [`.claude/rules/tasks.md`](../../../.claude/rules/tasks.md)。测试执行：只跑本任务测试文件与直接波及的已有测试；E2E 补跑 chromium + webkit。

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [add-falling-bulbs](add-falling-bulbs.md) | 两侧灯泡滚动下落、堆叠、窄屏与减弱动效 | FRONTEND | 表现层 | — | completed |
| 2 | [break-bulb-on-click](break-bulb-on-click.md) | 点击灯泡碎裂 | FRONTEND | 表现层 | 1 | completed |
| 3 | [toss-bulbs-on-scroll](toss-bulbs-on-scroll.md) | 灯泡固定在屏幕底部、每次滚动重新落下、破碎后熄灭 | FRONTEND | 表现层 | 1、2 | completed |
| 4 | [add-blackout-easter-egg](add-blackout-easter-egg.md) | 连锁碎裂与停电彩蛋 | FRONTEND | 表现层 | 3 | completed |

## DoD（Sprint 级）

- [x] 任务全部 completed，测试清单全部通过
- [x] `npm run check` 通过，`npm run lint` 本次改动文件无问题（全量余 1 个 Sprint 12 遗留错误 `tests/unit/media/spotify.test.ts` `_url`）；波及的 E2E（chromium + webkit）通过
- [x] Backlog 验收条件勾选
