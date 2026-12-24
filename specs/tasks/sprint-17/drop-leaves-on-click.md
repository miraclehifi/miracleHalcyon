# 任务：点击落叶

**Sprint**: 17 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-24，待作者确认交互）
**来源**: 作者 2026-12-24；US-08 BH-13；规格 reader-post-detail.md"两侧树枝"

## 变更点

- `branches.ts` 新增 `nearestLeaves()`：选出要脱落的叶子
- `growing-branches.ts`：监听点击，复制叶子做飘落动画，原处变空后重新长出
- 不引入物理引擎：叶子之间不需要碰撞，用固定的飘摆轨迹即可

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 选出最近的 6–14 片，由近到远 | `tests/unit/reader/branches.test.ts` |
| 2 | E2E | TC-US08-13 点击落叶、重新长出、正文不触发、减弱动效无落叶 | `tests/e2e/reader-growing-branches.spec.ts` |

## 影响范围回归

- E2E `reader-growing-branches`、`reader-toc`、`reader-navigation`、`reader-article`；`npm run check`、改动文件 lint

## 结果

- 先红后绿：E2E 在实现前失败（落叶 0 片）；单元未单独跑红
- 单元 `branches` 5 / 5；E2E 4 个文件 30 / 30（chromium + webkit，对 dev 服务运行）；此后调整了落叶翻转幅度，重跑 `reader-growing-branches` 8 / 8；`tsc --noEmit` 0 错误，改动文件 lint 通过。只改了 `.ts`，未重跑 `npm run check`
- 截图发现落叶同时翻到侧面、细得像针：改为每片翻转周期随机，侧面最窄保留 40%
- 加载幕布已由另一会话撤回（a8fca65），一并删掉等幕布收走的代码
- 连点空白处时阻止浏览器选中旁边文字
