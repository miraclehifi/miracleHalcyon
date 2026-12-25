# 任务：四季枝叶与换季过渡

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-01、BH-02；US-08 BH-10–14

## 变更点

- `branches.ts`、`growing-branches.ts`、`GrowingBranches.astro`：叶形随季节，换季过渡，首页可用，提供控制接口

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 各季叶形与数量比例 | `tests/unit/reader/branches.test.ts` |
| 2 | E2E | TC-US11-02 换季部分；US-08 既有用例在总开关关闭时仍通过 | `tests/e2e/reader-season-branches.spec.ts`、`reader-growing-branches.spec.ts` |
