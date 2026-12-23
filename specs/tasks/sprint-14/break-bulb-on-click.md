# 任务：点击灯泡碎裂

**Sprint**: 14 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-23）
**来源**: US-04 BH-14；规格 reader-post-list.md"两侧灯泡"

## 变更点

- `src/components/reader/falling-bulbs.ts`：灯泡层点击委托，命中图形的灯泡换成破碎版并标 `data-broken`
- 只有图形部分响应点击，空白处穿透

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | E2E | TC-US04-14 点击只碎一个、保持破碎、对读屏隐藏且不可聚焦 | `tests/e2e/reader-falling-bulbs.spec.ts` |

## 影响范围回归

- 同任务 1

## 结果

- TC-US04-14 chromium + webkit 通过；改变窗口宽度重排后仍保持破碎（未单独写用例）
