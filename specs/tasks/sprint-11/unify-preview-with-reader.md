# 任务：预览与读者端文章页统一

**Sprint**: 11 · **类别**: FRONTEND · **架构层级**: 领域 + 表现层 · **状态**: completed（2026-12-03）
**来源**: [Backlog: preview-match-reader](../../backlog/preview-match-reader.md)；规格 [admin-post-editor.md](../../ui/pages/admin-post-editor.md)"预览区"、[components.md](../../ui/components.md) `ArticleHeader`、markdown module-spec §4

## 变更点

- `src/components/article/ArticleHeader.tsx`（新，取代 `src/components/reader/ArticleHeader.astro`）：props `title`、`publishedAt`、`updated?`、`stats`、`tags: { label, href? }[]`；读者页 `[slug].astro` 改用（不加 client 指令）
- `src/components/article/article-paper.ts`：纸张框 class 常量，读者页与预览共用
- `src/lib/markdown/worker.ts`：`renderMarkdown` 后调用 `prepareArticleHtml`；回传 `words`（`readingStats(plainText(source))`）
- `MarkdownPreview`：新增 `publishedAt`、`tags` props；渲染纸张框 + `ArticleHeader` + `.article-content prose`
- `PostEditorPage`：预览区底色改为 `bg`，去掉自设的 `--article-bleed`（由纸张框设置），传日期与标签

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | `ArticleHeader`：日期 · 字数 · 阅读时长、有 `updated` 时显示"更新于"、标签有 / 无 `href` | `tests/unit/components/article-header.test.tsx` |
| 2 | E2E | 预览：正文 `#` 为 h2、唯一 h1 为文章标题、首段 `data-dropcap`、段首缩进、标题区有日期与标签、预览模式下正文宽 748px | `tests/e2e/editor-preview.spec.ts`（新用例 TC-US04-27） |

## 影响范围回归

- E2E `editor-preview`、`image-menu`（原用例点击预览 h1）、`editor-scroll-sync`、`image-layout`、`reader-article`、`reader-images`（chromium + webkit）
- `npm run test:build`（读者页构建产物）
- `npm run lint`、`npm run check`

## 结果

- 测试清单：`article-header` 2 / 2；TC-US04-27 chromium + webkit 通过（首跑期望 750 失败：纸张两侧各 1px 边框，读者页正文实际 748，修正期望值与文档）
- 波及：`markdown-preview` 单测通过（补 `publishedAt`、`tags` 与 `words`）；E2E `editor-preview`、`image-menu`、`editor-scroll-sync`、`image-layout`、`reader-article`、`reader-images` chromium + webkit 50 / 50（并发跑时 TC-US04-14 chromium、TC-US12-12 webkit 各失败一次，串行重跑 22 / 22）；`npm run test:build` 19 / 19；`lint`、`check` 通过
- TC-US04-09 期望改为正文 `#` 渲染为 h2（与读者页一致）
