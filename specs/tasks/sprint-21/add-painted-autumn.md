# 任务：秋季四种画面的插画版（09 秋阳、10 秋月、11 湖雨、12 秋雨）

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-11；作者 2026-12-25 定稿设计图后要求接进网页

范围只有首页；文章页和其他季节不动。做法与春、夏、冬相同，画布、暖光、点击、手机布局都用现有的。

## 与其他季节不同的地方

- 09、10、12 是同一副枫枝，共用一套图集，昼夜只换着色器；11 是芦苇湖，自带一套枝叶（同冬季的做法），没有风，只有雨点打在苇叶上的轻颤
- 11、12 的底部是一整片湖，不是水洼：涟漪铺满湖面、近大远小，漂着的是细长黄叶或枫叶
- 12 的光有两处：船头的纸灯一直亮着，另一处跟着鼠标
- 手机上 11 改取栈桥那一角，12 的小船挪到枝条左下方的水面

## 变更点

- 素材 `src/assets/season/autumn/*.webp` 与骨架 `painted/autumn/{maple,reeds}.json`：由 `references/season-paint/autumn/atlas.mjs`（枫枝、芦苇）、`web.mjs`（远景、居民、浮叶、静态图）导出
- `painted/autumn.ts`：秋季清单
- 居民：`painted/squirrel.ts`（09、11）、`painted/boat.ts`（12）；10 沿用 `shadow.ts`
- 公用文件只加可选项，春、夏、冬不填就不生效：`wet.ts` 整片湖、第二处光、不同的浮物；`live.ts` 一种组合可以有自己的手机构图，水珠随枝叶走；`foliage.ts` 风的大小、雨点敲打；`tone.ts` / `painter.ts` 月光与第二处光
- `PaintedAutumn.astro`；`stage.ts`、`painted.css`、`SeasonScene.astro` 放开秋季

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 两份骨架：小枝都能追到枝干，贴图不出图集；枫叶掉下后几分钟内不补；芦苇不掉东西 | `tests/unit/reader/autumn-scenes.test.ts` |
| 2 | 单元 | 09 松鼠点一下跑出画面、6–10 秒后回来，11 的只在原地一惊；12 小影子遇光压低叶子，光走开 3 秒后抬起，点一下船晃 | 同上 |
| 3 | 单元 | 湖面：涟漪落在水面范围内，点一下推开浮叶；没有湖的季节行为不变 | 同上 |
| 4 | E2E | TC-US11-12：四种组合各显示自己的插画，只下载自己的图；点击、换天气、换昼夜、换季正确；减弱动效为静态图；手机不挡文字 | `tests/e2e/reader-painted-autumn.spec.ts` |

旧用例调整：首页不再有矢量画面，`reader-season-scene.spec.ts`、`reader-season-branches.spec.ts` 里拿秋季首页当矢量样本的用例改在文章页测；`reader-painted-shade.spec.ts` 换季后改为看到秋季插画，抚摸改成边摸边看（WebKit 无显卡时帧率低）。

影响范围回归：春、夏、冬的单元测试与 `reader-painted-*.spec.ts`、`reader-season-scene.spec.ts`、`reader-ambience.spec.ts`。

## 性能目标

手机每帧脚本中位 ≤ 4ms（6 倍降速）；手机每种画面图片 ≤ 160KB；电脑每种画面 ≤ 600KB。

## 结果（2026-12-25）

- 图片：电脑每种画面约 310–540KB，手机约 90–150KB
- 每帧脚本：手机（6 倍降速）中位 1.4–2.2ms，最慢的 5% 帧 2.3–3ms；电脑约 0.5ms。用电脑模拟，没有在真手机上测
- 真实页面文字对比度（1440×819、1920×1080、390×844、360×640，含滚到底）：最低 4.72，全部 ≥ 4.5
- 公用部分新增的可选项，春、夏、冬不填就不生效：`Scene.narrow` / `moon`、`Wear.phone`、`Cast.afloat`、`Resident.glow`；`Puddles.lake` / `slant` / `floats`、`Afloat` 可给多种；`Habit.wind` / `patter`；`Roof.dry`；`Tone` 的 `beacon` / `moon`
- 未做：`test:build`、全量回归、code-review（Sprint 末统一做）
