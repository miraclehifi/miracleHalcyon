# 任务：05 树荫的插画版与可互动的小猫（试接一张）

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-07；作者 2026-12-24"只把 05 树荫和可互动的小猫接进网页，在手机上测流畅度"

先接一种组合，确认画质、流畅度和体积，再决定其余 15 种是否照做。其余组合这次仍是原来的矢量画面。

## 变更点

- 新增 `scene/painted/`：`PaintedShade.astro`（分层插画；接入夏季其余三种后改名 `PaintedSummer.astro`）、`shade.ts`（显示、落叶、按需加载小猫）、`kitten-rig.ts`（骨骼权重、弹簧、行为，纯函数）、`kitten-view.ts`（WebGL2 绘制）
- 素材 `src/assets/season/summer/*.webp`，由 `references/season-paint/summer/web.mjs` 导出
- `stage.ts`：公共接口 `Stage` 增加 `pointer`；组合为夏晴昼且在首页时改画插画层
- 首页去掉页脚，季节入口移到底部居中（`ReaderLayout` 的 `footer`、`AmbienceSwitch` 的 `align`）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 静止时网格不变形；头、尾、腿的权重只作用在各自区域 | `tests/unit/reader/kitten-rig.test.ts` |
| 2 | 单元 | 叫醒后睁眼、约 3.4 秒后睡着，10 帧与 60 帧每秒的时长一致；抚摸时打呼噜；减弱动效不计算 | 同上 |
| 3 | E2E | TC-US11-07：只在首页夏晴昼出现；点空白处小猫醒来再睡着；换季后收起；减弱动效为静态图 | `tests/e2e/reader-painted-shade.spec.ts` |
| 4 | E2E | TC-US11-08：手机上枝条在简介下方，不碰文字；没有页脚，季节入口可用 | 同上 |

## 性能目标

手机：小猫醒着时每帧脚本 ≤ 4ms（6 倍降速），图片 ≤ 160KB，脚本增量 ≤ 8KB（gzip）；真机帧率由作者用手机打开测试页读数。
