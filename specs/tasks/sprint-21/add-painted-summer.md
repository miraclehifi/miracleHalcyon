# 任务：夏季其余三种画面的插画版（06 萤火、07 雷雨、08 远雷）

**Sprint**: 21 · **状态**: completed（作者 2026-12-25 看过画面，认可） · **来源**: US-11 BH-09；作者 2026-12-25 要求把夏季剩下三种按设计稿做成插画版

先做 06 给作者看，再铺 07、08。范围只有首页；05 树荫、文章页和其他季节的画面不变。

## 变更点

- 三种组合与 05 共用枝条骨架和图集（右侧枝头以 05 现在的为准），夜色、阴天在着色器里按设计稿的色阶调；另外只下载各自的远景和居民
- 复用春季的调色与暖光（`tone.ts` 加夏季两组参数）；雨丝从 `wet.ts` 提成 `rain.ts`，多了闪电照亮与雨势
- `fireflies.ts`：萤火虫的飞行、明灭、散开聚回，以及照亮叶子；`storm.ts`：阵雨、水花、远处闪电
- `shadow.ts`、`tail.ts`：小影子与猫尾巴的分片变形和行为
- `live.ts`：居民可以自带整屏的天气（`Sky`），点击可让两侧枝叶一起晃；`actor.ts`、`stage.ts`、`painted.css` 相应放开夏季四种组合，停灯位置按组合取
- 远景、暖光、昼夜显隐的样式两季共用；夜色滤镜抽成 `PaintedNight.astro`；`PaintedShade.astro` 改名 `PaintedSummer.astro`
- 静态图：05 的静态枝叶加滤镜得到夜色和阴天，天气用一张静态图，只在减弱动效或没有 WebGL2 时下载
- 素材脚本 `references/season-paint/summer/moods.mjs`；参考图调研 `references/season-paint/summer/refs.md`，据此加了 06 远处的小光点、07 的远雨与双水圈、08 的两层夜雨与枝叶剪影

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 萤火虫明灭、散开后聚回、遇文字变淡；闪电不超过 35%、间隔 ≥ 20 秒、白天不闪；小影子躲光后回来，08 只在微亮时现身；猫尾巴根部不动、点击后甩一下 | `tests/unit/reader/summer-scenes.test.ts` |
| 2 | E2E | TC-US11-10：三种组合各显示自己的插画，只下载自己的远景；换天气、换昼夜画布不重建；减弱动效为静态图；手机不挡文字 | `tests/e2e/reader-painted-summer.spec.ts` |

影响范围回归：`kitten-rig.test.ts`、`scene-weather.test.ts`、`reader-painted-shade.spec.ts`、`reader-painted-spring.spec.ts`、`reader-season-scene.spec.ts`。

## 性能目标

与 05 相同：手机每帧脚本 ≤ 4ms（6 倍降速）；每种组合在 05 的基础上最多多下载 100KB。
