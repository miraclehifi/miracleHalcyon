# Sprint 18：滚动条样式

**状态**: completed（2026-12-24，待 code-review、发布）
**创建**: 2026-12-24
**Feature**: F-002 博客首页与阅读（增量 US-01 BH-11，[Backlog: scrollbar-style](../../backlog/scrollbar-style.md)）
**规划方式**: SDD-Lite 增量（无新 Domain、无架构变更、无新依赖）。与 Sprint 17 代码文件不重叠

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [restyle-scrollbar](restyle-scrollbar.md) | 全站滚动条改为圆角细滑块 | FRONTEND | 表现层 | — | completed |
| 2 | [restyle-scrollbar-macos](restyle-scrollbar-macos.md) | 参考 macOS：滚动浮出、停下淡出、悬停变粗 | FRONTEND | 表现层 | 1 | completed |

## DoD（Sprint 级）

- [x] 任务 completed，测试清单全部通过
- [x] `npm run check` 通过、改动文件无 lint 报错（全量 lint 余 1 个既有报错：`tests/unit/media/spotify.test.ts:59`）；波及的 E2E（chromium + webkit）通过，个别灯箱用例因并行负载超时，单独重跑通过；`test:build` 19/19
- [x] Backlog 验收条件勾选
