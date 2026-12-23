# 任务：灯泡固定在屏幕底部，每次滚动重新落下，破碎后熄灭

**Sprint**: 14 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-23）
**来源**: 作者 2026-12-23 上线后反馈；US-04 BH-11、BH-14；规格 reader-post-list.md"两侧灯泡"。取代任务 1 中"停在页脚上边线、落完静止"的规则

## 变更点

- `FallingBulbs.astro`：灯泡层由 `sticky` 改 `fixed`；视口 ≥ 1328px 时页脚文字收进 896px 正文列（只影响带灯泡的页面）
- `bulb-physics.ts`：新增 `toss()`，弹起落定的灯泡；同一灯泡 60 步内不重复弹
- `falling-bulbs.ts`：每次滚动调用 `toss()`；减弱动效时不弹
- `LightBulb.astro`：破碎图形的玻璃由 `bulb-glass` 改为 `bg`

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 弹起后重新落下，落定后仍在墙内、互不重叠；连续弹不会越飞越高（2 个种子） | `tests/unit/reader/bulb-physics.test.ts` |
| 2 | E2E | TC-US04-11 堆在视口底部、不挡页脚文字、往回滚重新落下 | `tests/e2e/reader-falling-bulbs.spec.ts` |
| 3 | E2E | TC-US04-14 破碎后玻璃无主题色、灯丝保留 | 同上 |

## 影响范围回归

- 单元 `falling-bulbs`；E2E `reader-shell`、`reader-post-list`、`reader-post-card`、`reader-page-transition`（页脚与列表页）；`npm run check`、改动文件 lint

## 结果

- 先红后绿：单元 2 条、TC-US04-14 在改动前失败；TC-US04-11 未单独跑红
- 单元 `bulb-physics` + `falling-bulbs` 9 / 9；正式构建下 5 个 E2E 文件 46 / 46（chromium + webkit）；`npm run check` 0 错误，改动文件 lint 通过
- 本机一次滚动后约 3–4 秒重新落定
- 注意：`astro check` 与 `astro dev` 同时跑会重建共用的 `.vite` 缓存，开发服务器随后报 500；两者要错开
