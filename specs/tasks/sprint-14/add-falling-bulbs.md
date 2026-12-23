# 任务：两侧灯泡滚动下落

**Sprint**: 14 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-23）
**来源**: US-04 BH-11–13；规格 reader-post-list.md"两侧灯泡"、components.md `LightBulb` / `FallingBulbs`、design-tokens.md"灯泡装饰"

## 变更点

- 依赖：`matter-js`（MIT）、`@types/matter-js`（dev）
- `src/styles/tokens.css`：`bulb-glass`、`bulb-line`、`bulb-filament`
- `src/components/reader/LightBulb.astro`（新增）：完整 / 破碎两个 SVG `<symbol>`
- `src/components/reader/bulb-physics.ts`（新增）：灯泡刚体、墙与地面、投放、步进（不碰 DOM）
- `src/components/reader/falling-bulbs.ts`（新增）：侧宽 / 数量 / 进度纯函数，DOM 绑定；物理引擎按需动态加载
- `src/components/reader/FallingBulbs.astro`（新增）：两侧灯泡层
- `src/layouts/ReaderLayout.astro`：新增 `before-footer` 具名插槽；`/posts`、`/posts/page/:n` 使用

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 侧宽、每侧数量、滚动进度 → 应落数量 | `tests/unit/reader/falling-bulbs.test.ts` |
| 2 | 单元 | 灯泡落定后都在墙内、地面以上，互不明显重叠 | `tests/unit/reader/bulb-physics.test.ts` |
| 3 | E2E | TC-US04-11 滚动下落、堆住、不收回 | `tests/e2e/reader-falling-bulbs.spec.ts` |
| 4 | E2E | TC-US04-12 窄视口与标签页没有灯泡 | 同上 |
| 5 | E2E | TC-US04-13 减弱动效直接堆好 | 同上 |

## 影响范围回归

- 单元 `tests/unit/tokens.test.ts`；E2E `reader-post-list`、`reader-shell`、`reader-page-transition`（chromium + webkit）
- `npm run test:build`、`npm run lint`、`npm run check`

## 结果

- 测试清单全部通过：单元 7 / 7；E2E 与下一任务合计 5 条，chromium + webkit 全过
- 波及：`tokens.test.ts` 通过；E2E `reader-post-list`、`reader-post-card`、`reader-shell`、`reader-page-transition` 连同新用例 44 / 44（chromium + webkit）；`npm run test:build` 19 / 19；`npm run check` 0 错误
- 灯泡层用 `position: sticky; bottom: 0` 放在页脚之前，不需要脚本跟随页脚；物理坐标以地面为 0，页脚上移不影响模拟
- 物理引擎单独成块（85KB，gzip 约 27KB），只在空间足够且要落灯泡时加载；全部落定后停止动画帧
- 本机 Chromium 从一次滚到底到全部落定约 5–6 秒，帧间隔 p95 16.8ms
