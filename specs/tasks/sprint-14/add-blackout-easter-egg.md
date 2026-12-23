# 任务：连锁碎裂与停电彩蛋

**Sprint**: 14 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-23）
**来源**: US-04 BH-14（连锁）、BH-15；规格 reader-post-list.md"停电彩蛋"

## 变更点

- `falling-bulbs.ts`：`chain()` 连锁碎裂；全碎时触发停电；恢复后清空并落下彩色灯泡
- `BlackoutScene.astro`、`blackout.ts`、`src/styles/blackout.css`（新增）：遮黑层、手电筒、垂灯、恢复
- `src/styles/tokens.css`：`bulb-glass-*`、`bulb-filament-*` 各 8 色（灯丝同色系为作者看后补充）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 连锁只传给相邻且没碎的灯泡，概率为 0 时只碎一个 | `tests/unit/reader/falling-bulbs.test.ts` |
| 2 | 单元 | 彩色令牌与 design-tokens.md 一致 | `tests/unit/tokens.test.ts` |
| 3 | E2E | TC-US04-16 停电、手电筒、点灯恢复、彩色灯泡 | `tests/e2e/reader-falling-bulbs.spec.ts` |
| 4 | E2E | TC-US04-16 减弱动效与 Esc 恢复 | 同上 |

## 影响范围回归

- E2E `reader-falling-bulbs` 其余用例、`reader-post-list`、`reader-post-card`、`reader-shell`、`reader-page-transition`；`npm run test:build`、`npm run check`、改动文件 lint

## 结果

- 先红后绿：单元 3 条、TC-US04-16 两条在改动前失败
- 单元 `tests/unit/reader` + `tokens` 111 / 111；正式构建下 5 个 E2E 文件 50 / 50（chromium + webkit）；`npm run test:build` 19 / 19；`npm run check` 0 错误，改动文件 lint 通过
- 连锁参数由模拟选定：40 个灯泡中位数 12 下、20 个 8 下；实测一次分别为 18 下、6 下
- 停电层不拦截点击，也不影响读屏软件；停电场景固定用暗色令牌，亮暗主题看起来一样
- 补充：彩色灯泡的灯丝改为同色系（先红后绿）；暗色主题碎后灯丝改用玻璃色，否则融进背景。改后 E2E `reader-falling-bulbs` 14 / 14（chromium + webkit，对 dev 服务运行）、令牌与灯泡单元 5 / 5、check 0 错误、lint 通过；其余 E2E 与 test:build 未重跑
