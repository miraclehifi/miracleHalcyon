# Sprint 11：预览与读者端文章页统一

**状态**: completed（2026-12-03，已发布：版本 a2603fca，code-review / verify 待补）
**创建**: 2026-12-03
**Feature**: F-001 文章写作（增量，[Backlog: preview-match-reader](../../backlog/preview-match-reader.md)）
**规划方式**: SDD-Lite（实现偏离规格的修复：单一 US-04，无新 Domain、无数据 / 接口变更；UI 规格已更新 admin-post-editor.md"预览区"）

> 目标：写文章页预览与前台文章详情页看到的一样——同一纸张框、同一标题区组件、同一正文后处理与版式。
> 粒度按 [`.claude/rules/tasks.md`](../../../.claude/rules/tasks.md)。测试执行：只跑本任务测试文件与直接波及的已有测试；E2E 补跑 chromium + webkit。

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [unify-preview-with-reader](unify-preview-with-reader.md) | `ArticleHeader` 改 React 共用、纸张框共享、预览 Worker 走 `prepareArticleHtml` 并回传字数、预览正文加 `.article-content` | FRONTEND | 领域 + 表现层 | — | completed |

## DoD（Sprint 级）

- [x] 任务 completed，测试清单全部通过
- [x] `npm run lint`、`npm run check` 通过；波及的单测、E2E（chromium + webkit）通过
- [x] Backlog 验收条件勾选
