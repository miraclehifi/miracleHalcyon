# 任务：文章详情页两侧树枝

**Sprint**: 17 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-24，待作者确认交互）
**来源**: US-08 BH-10–12；规格 reader-post-detail.md"两侧树枝"；设计稿 05b / 05c / 05d

## 变更点

- 新增 `branches.ts`（纯函数：按种子生成枝条与叶子、应长叶子数）、`growing-branches.ts`（测量、绘制、滚动与鼠标）、`GrowingBranches.astro`（容器与动画样式）
- `posts/[slug].astro` 引入；`TagPostsNav`、`TableOfContents` 加 `data-side-text` 供避让
- `tokens.css` 新增 `branch`、`leaf-*`
- 实现用 SVG + CSS 动画：叶子需要逐片响应鼠标与主题切换，长好后没有持续开销

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 枝条在范围内且避开文字区、叶子不早于枝条、同种子相同；应长叶子数 | `tests/unit/reader/branches.test.ts` |
| 2 | E2E | TC-US08-10 生长、随进度长出、不压文字、形状固定 | `tests/e2e/reader-growing-branches.spec.ts` |
| 3 | E2E | TC-US08-11 鼠标经过 | 同上 |
| 4 | E2E | TC-US08-12 减弱动效与窄屏 | 同上 |

## 影响范围回归

- 单元 `tokens`；E2E `reader-article`、`reader-toc`、`reader-navigation`；`npm run check`、改动文件 lint

## 结果

- 先红后绿：单元 2 个文件在实现前失败；E2E 在实现后首次运行，未单独跑红
- 单元 `tests/unit/reader` + `tokens` 118 / 118；5 个 E2E 文件 40 / 40（chromium + webkit，对 dev 服务运行）；`npm run check` 0 错误（此后只改了测试等待方式与一条阴影样式），改动文件 lint 通过
- 正式构建、`test:build`、全量回归未跑
- 作者看第一版设计稿后要求"更柔曲折一些"：枝条由随机转折改为围绕大致朝向摆动的 S 形
