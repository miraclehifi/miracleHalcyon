# 任务：春季四种画面的插画版（01 春日、02 夜樱、03 春雨、04 夜雨）

**Sprint**: 21 · **状态**: completed · **来源**: US-11 BH-07；作者 2026-12-25 要求按 05 树荫的做法做春季

先做 01 给作者看，听完意见再铺 02–04。范围只有首页；文章页和其他季节不动。

## 变更点

- 素材 `src/assets/season/spring/*.webp` 与骨架 `painted/blossom-data.json`：由 `references/season-paint/spring/atlas.mjs`、`sparrow.mjs`、`residents.mjs`、`web.mjs` 导出。同一种花只放一份，枝上每朵花是它的一次摆放；另有"少一瓣的花"和"那一瓣"，所以飘落的就是枝上那片花瓣
- `painted/foliage.ts`：花梗当作小枝，花和花苞长在梗端；支持共用贴图、只掉一瓣、按场景调整飘落快慢。夏季的数据格式和表现不变
- `painted/live.ts` 拆成公用部分（组合、坐标换算、点击）与各季的清单（`summer.ts`、`spring.ts`）；`stage.ts` 按组合选插画
- `painted/puppet.ts`、`motion.ts`：居民的分片变形与弹簧等动作工具；四位居民各一个文件：`sparrow.ts`、`peek.ts`、`puffed.ts`、`umbrella.ts`
- `painted/tone.ts`、`painter.ts`：夜色、阴天、暖光的着色器；`painted/wet.ts`：雨丝、涟漪、浮着的花瓣
- `actor.ts`：暖光的位置与避让文字；`live.ts` 的 `Scene`：同一季里每种组合各不相同的部分，换组合不重建画布
- `PaintedSpring.astro`：春季的分层；显示条件与 05 写在同一处
- 02–04 与 01 共用枝条骨架和图集，夜色、阴天、暖光在着色器里调；只多下载各自的远景和居民
- 参考图改进（作者 2026-12-25 同意按 `references/season-paint/spring/refs.md` 的清单改 02–04）：灯光三段与灯前暗影（`tone.ts` 的 `core`、`foliage.ts` 的 `ahead`）、远雨、涟漪大小、聚着漂的花与倒影（`wet.ts`）、水珠与叶伞滴水（`beads.ts`，挂点 `blossom-beads.json` 由 `references/season-paint/spring/beads.mjs` 导出）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 每朵花都能追到一根枝条；四根枝条都点得到；花瓣会落完，下雨时落到水面 | `tests/unit/reader/blossom.test.ts` |
| 2 | 单元 | 四位居民：01 飞走后回来；02、04 躲光后回来，04 不走出空地；03 睁眼后又闭上、脚不离枝 | `tests/unit/reader/spring-residents.test.ts` |
| 3 | 单元 | 水珠跟着枝条，缺瓣的花上没有；攒满后落到水面起涟漪，点一下附近的抖落；叶伞下滴水，小影子躲开时没有 | `tests/unit/reader/spring-rain.test.ts` |
| 4 | E2E | TC-US11-09：四种春季组合各显示自己的插画，换季、换天气、换昼夜后切换正确；减弱动效为静态图 | `tests/e2e/reader-painted-spring.spec.ts` |

影响范围回归：`kitten-rig.test.ts`、`reader-painted-shade.spec.ts`、`reader-painted-summer.spec.ts`、`reader-season-scene.spec.ts`、`reader-season-branches.spec.ts`（首页春季换成插画后，"春天只落花瓣"改在文章页测）。

## 性能目标

与 05 相同：手机每帧脚本 ≤ 4ms（6 倍降速）；手机图片 ≤ 160KB；四种组合共用图集，总体积不随组合数翻倍。
