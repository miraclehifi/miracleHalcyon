# 任务：滚动时树枝摇摆

**Sprint**: 17 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-24，待作者确认交互）
**来源**: 作者 2026-12-24；US-08 BH-14；规格 reader-post-detail.md"两侧树枝"

## 变更点

- `branches.ts`：枝条附带折点与所属主枝，叶子附带所在枝条与位置
- 新增 `branch-sway.ts`（纯函数）：弯曲后的形状、弹簧、弯曲上限
- `growing-branches.ts`：滚动时逐帧更新，静止后停止
- 不用 matter-js：枝条之间没有碰撞，带阻尼的弹簧足够，也不增加文章页体积

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 弯曲时根部不动、分枝不脱离、枝长不变；不弯时等于原形状 | `tests/unit/reader/branch-sway.test.ts` |
| 2 | 单元 | 弹簧越过平衡点后逐渐静止 | 同上 |
| 3 | 单元 | 弯曲上限不让枝叶进入侧栏文字 | 同上 |
| 4 | E2E | TC-US08-14 滚动摇摆、停下恢复、减弱动效不动 | `tests/e2e/reader-growing-branches.spec.ts` |

## 影响范围回归

- 单元 `branches`；E2E `reader-growing-branches`、`reader-toc`、`reader-navigation`、`reader-article`；类型检查、改动文件 lint

## 结果

- 测试先于实现写好，但未单独跑红
- 单元 `branches` + `branch-sway` 9 / 9；E2E 4 个文件 32 条，末次整组 31 / 32，唯一失败是 TC-US08-14 在 WebKit 按帧滚动、帧率低时滚得慢，改为按固定速度滚动后 `reader-growing-branches` 重复 2 遍 20 / 20（chromium + webkit，对 dev 服务运行）；`tsc --noEmit` 0 错误，改动文件 lint 通过；未重跑 `npm run check`
- 实测（chromium，1920）：滚一格梢头最多移动约 22px、约 4 秒静止；快速滚动最多约 56px、约 6 秒完全静止；过程中叶子未碰到侧栏文字；每帧计算 p50 0.6ms、p95 1.1ms
- 发现并修复：掉帧时每帧最多推进 50ms，摇摆变成慢动作、迟迟不停 → 按真实时间推进
