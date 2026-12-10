# 读者端页面切换过渡动画

| 字段 | 值 |
|------|-----|
| 状态 | done |
| 类型 | Task |
| 优先级 | P2-Medium |
| 来源 | 作者需求 |
| 日期 | 2026-12-10 |
| 创建者 | miraclehifi |

## 描述

读者端页面之间跳转是整页硬切，比较生硬。用浏览器原生的跨文档 View Transitions 给页面切换加过渡：顶栏保持不动，主体内容"旧页淡出 → 新页轻微上移淡入"。

## 目标与验收

**目标**: 读者端站内跳转有连贯的过渡，同时保持"读者端不加载 React、不引入客户端路由"、主题切换扩散动画不受影响。

**验收条件**:
- [x] [reader-shell.md](../ui/pages/reader-shell.md)新增"页面切换"规则；[design-tokens.md](../ui/design-tokens.md)"过渡"例外补页面切换；US-01 增加验收标准、BH-10、TC-US01-10
- [x] 读者端站内跳转（含前进 / 后退）：旧页 120ms 淡出，新页延迟 90ms 后 260ms 淡入并从下方 8px 上移到位；顶栏可见时保持不动，只有当前项颜色交叉淡化
- [x] 跳转前或跳转后顶栏不在视口内时，顶栏随主体一起过渡，不出现顶栏从屏幕外飞入 / 飞出
- [x] `prefers-reduced-motion: reduce` 时只做 200ms 交叉淡化，无位移
- [x] 不支持跨文档 View Transitions 的浏览器照常跳转，无动画、无报错
- [x] 书影音页（`/media`、`/media/{type}`）不参与，进出直接跳转
- [x] 后台页面不启用页面过渡；主题切换扩散动画照旧（顶栏不被单独拆层）

## 影响分析

- **影响范围**: `src/layouts/BaseLayout.astro`（head 插槽）、`src/layouts/ReaderLayout.astro`、`src/components/reader/MediaPage.astro`、新增 `src/styles/page-transition.css`；读者端全部页面；F-002 US-01（新增 BH-10、TC-US01-10）；主题切换 E2E `reader-theme` 回归
- **依赖项**: 无
- **决策**（2026-12-10，AI 设计，作者要求文档阶段不逐项确认）:
  - **原生跨文档过渡，不用 Astro `<ClientRouter />`**：读者页是构建时预渲染的多页站点，各页有原生脚本（海报墙、灯箱、阅读进度、主题切换）。ClientRouter 会把整站变成客户端路由，脚本需改成监听 `astro:page-load` 重新初始化，改动面大且容易漏；CSS `@view-transition { navigation: auto; }` 只在支持的浏览器（Chromium 126+、Safari 18.2+）生效，其余浏览器照常整页跳转，渐进增强
  - **"淡出 → 上移淡入"而不是滑动**：站点气质像纸质读物，动效保持克制；页面之间没有明确的层级方向（导航、标签、上一篇 / 下一篇互相跳），左右滑动会暗示不存在的方向
  - **顶栏用脚本按需命名**：`view-transition-name: site-header` 只在 `pageswap` / `pagereveal` 时、且顶栏在视口内才设置，过渡结束（或页面从往返缓存恢复）后清除。原因：顶栏不吸顶，滚动后在视口外，若始终命名会从屏幕外飞入；常驻命名还会让主题切换的同文档过渡把顶栏拆成单独一层，破坏圆形扩散
  - **只在读者端启用**：过渡样式由 `ReaderLayout` 引入，后台不引入（跨文档过渡需新旧两页都声明才生效）
  - **书影音页不参与**（实现中发现，2026-12-10）：Playwright WebKit 在过渡期间渲染海报墙（Masonry 逐帧弹簧入场）稳定崩溃，排除滤镜 / 3D / 遮罩 / 图片后确认由海报墙脚本触发；海报墙与分类导航本身已有入场动效，整页淡入属重复动效。改为 `ReaderLayout` 按页输出 `@view-transition` 声明，书影音页传 `pageTransition={false}`
  - **设计稿不改**：Pencil 画不出动画，规则写在页面规格里

## 估算

- **规模**: S

## 备注

- 2026-12-10 完成：Sprint 13 任务 add-page-transitions；规则已吸收到 reader-shell.md"页面切换"、design-tokens.md"过渡"、US-01 BH-10 / TC-US01-10
- SDD-Lite：单一 US（F-002 US-01）增量，无新 Domain、无架构变更。F-002 处于 validation，任务排入 Sprint 13（[add-page-transitions](../tasks/sprint-13/add-page-transitions.md)）
- 2026-12-10 发布：push 33057f8 触发 Workers Builds，版本 a030d78c；线上冒烟与 TC-US01-10（chromium + webkit 8/8）通过
