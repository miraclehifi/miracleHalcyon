# 写文章页预览与读者端文章页统一

| 字段 | 值 |
|------|-----|
| 状态 | done（2026-12-03，已发布：版本 a2603fca） |
| 类型 | Bug（实现偏离规格） |
| 优先级 | P2-Medium |
| 来源 | 作者（2026-12-03） |
| 日期 | 2026-12-03 |
| 创建者 | miraclehifi |
| Feature | F-001 文章写作（增量，US-04 约束"预览与读者端同一套渲染规则"） |
| Sprint | [Sprint 11](../tasks/sprint-11/_index.md) |

## 描述

后台写文章页的预览与前台文章详情页实际看到的不一样，要以前台为准统一。

规格（admin-post-editor.md"预览区"、US-04 约束）本来就要求排版与读者端一致，但预览只共用了 `.prose` 和渲染器，读者页另外一层排版没有接上：

| 项 | 读者页 `/posts/[slug]` | 预览（修复前） |
|----|------|------|
| 正文后处理 `prepareArticleHtml` | 正文 h1 降为 h2、首段标记首字下沉 | 没有：正文 `#` 仍是 h1 |
| `.article-content` 版式 | 段首缩进 2 字、首字下沉 | 没有 |
| 正文宽度 | 纸张 840 − 两侧边框 1 − 两侧内边距 45 = 748px | `max-w-prose` 864px |
| 纸张 | 细边框圆角，标题区与正文间距 40 | 无边框，`surface` 底 |
| 宽图外扩 `--article-bleed` | 45px（手机 20px） | 40px（手机 16px） |
| 标题区 `ArticleHeader` | 标题 + 日期 · 字数 · 阅读时长 + 标签 + 底部分隔线 | 只有加粗标题 |

## 实施方案

- 标题区组件 `ArticleHeader` 由 Astro 改为 React（`src/components/article/ArticleHeader.tsx`），读者页（静态渲染，无 client 指令）与预览共用；标签：读者页为链接，预览为不可点的 `TagChip`
- 纸张框样式提成共享常量（`src/components/article/article-paper.ts`），读者页与预览共用
- 预览 Worker 在 `renderMarkdown` 之后同样调用 `prepareArticleHtml`，并回传字数统计（`readingStats(plainText(source))`，不占主线程）
- 预览正文容器加 `article-content`；预览区底色改为页面底色 `bg`
- 预览标题区数据：标题（空时"无标题"）、发布日期（设置里的日期，未选为今天）、字数与阅读时长、标签；不显示"更新于"（预览即将发布的样子）
- 不纳入：读者页三栏外的同标签文章、目录、上一篇 / 下一篇、阅读进度条（导航，不属于文章本体）

## 验收条件

- [x] 预览正文 `# 标题` 渲染为 h2，页面唯一 h1 为文章标题
- [x] 预览正文段首缩进、首段首字下沉（`p[data-dropcap]`），与读者页同一套 CSS
- [x] 预览纸张框、正文宽度、宽图外扩与读者页一致（预览模式下正文宽 748px）
- [x] 预览标题区显示日期 · 字数 · 阅读时长与标签，结构与读者页同一组件
- [x] 读者页文章详情输出不变（reader-article 等 E2E 通过）

设计稿：admin.pen `03` 预览区已同步（2026-12-03），03b 局部预览面板改页面底色。

知识去向：规则 → admin-post-editor.md"预览区"、components.md `ArticleHeader`、markdown module-spec §4；测试 → US-04 TC-US04-27；实现 → `src/components/article/ArticleHeader.tsx`、`src/components/article/article-paper.ts`、`src/lib/markdown/worker.ts`

## 估算

- **规模**: S（1 个任务）
