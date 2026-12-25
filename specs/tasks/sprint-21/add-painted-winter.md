# 任务：冬季四种画面的插画版（13 雪后、14 寒星、15 小雪、16 夜雪）

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-10；作者 2026-12-25 定稿设计图后要求接进网页

范围只有首页；文章页和其他季节不动。做法与春、夏相同，画布、暖光、点击、手机布局都用现有的。

## 与春、夏不同的地方

四种画面的积雪厚薄和配色都不同（融雪、薄霜、新雪、厚雪），调色调不出来。所以排布共用一份，图集每种画面各一份，换天气、换昼夜时枝条淡入淡出；只下载正在看的那一份。

## 变更点

- 素材 `src/assets/season/winter/*.webp` 与骨架 `painted/winter-data.json`：由 `references/season-paint/winter/atlas.mjs`（枝条）、`web.mjs`（远景、静态图、居民）导出。一簇细枝连同枝上的雪是一条会弯的带子；另有一批能掉的雪块
- `painted/winter.ts`：冬季清单；`painted/snowfall.ts`：雪花、雪末、霜晶、融雪的水滴；`painted/stars.ts`：闪烁的星与流星
- 居民：`painted/rabbit.ts`（13）、`painted/ears.ts`（15）、`painted/gazer.ts`（14）
- 公用文件只加可选项，春、夏不变：`live.ts` 一种组合可以自带枝叶，居民自带的天气能接住落下的雪；`foliage.ts` 枝干带子的宽度、不摇摆的雪块、整块下落；`tone.ts` 只加暖光、不改底色的调色
- `PaintedWinter.astro`；`stage.ts`、`painted.css`、`SeasonScene.astro` 放开冬季

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 四份骨架：每簇细枝都能追到一根枝干，雪块掉下后落到雪地、过一会儿补上，14 没有能掉的雪 | `tests/unit/reader/winter-scenes.test.ts` |
| 2 | 单元 | 13 雪兔点一下跳走、6–10 秒后回来；15 耳朵缩进雪里再伸出；14 小影子躲光后回来 | 同上 |
| 3 | 单元 | 16 雪花被推开后回到原来的路线；流星划过后消失 | 同上 |
| 4 | E2E | TC-US11-11：四种组合各显示自己的插画，只下载自己的远景与枝条；换天气、换昼夜、换季切换正确；减弱动效为静态图；手机不挡文字 | `tests/e2e/reader-painted-winter.spec.ts` |

影响范围回归：春、夏的单元测试与 `reader-painted-*.spec.ts`、`reader-season-scene.spec.ts`。

## 性能目标

手机每帧脚本 ≤ 4ms（6 倍降速）；手机每种画面图片 ≤ 160KB；电脑每种画面 ≤ 600KB。

## 结果（2026-12-25）

- 图片：电脑每种画面约 430–490KB，手机约 76–115KB
- 每帧脚本（手机，6 倍降速）：中位 2–4ms，在目标 4ms 内；最慢的 5% 帧为 4–7ms，超出目标；电脑约 0.4ms。没有在真手机上测
- 真实页面文字对比度（1440×819、390×844、360×640，含滚到底）：全部 ≥ 4.5
- 公用部分新增的可选项：`Scene.wear`、`Resident.behind`、`Sky.loose` / `land`，`Habit.clump`、`tops.stiff`，`Tone` 的 `lamp`；春、夏不填就不生效
