# 任务：文章卡片细线框样式

**Sprint**: 15 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-23）
**来源**: US-04 BH-02、BH-09；规格 reader-post-list.md"文章卡片"、components.md `PostCard`

## 变更点

- `src/components/reader/PostCard.tsx`：单层直角实线框、四角十字标记；日期移到标题右侧；标签改直角色块；悬停换成底色 + 上移 3px
- `src/components/reader/PostCardList.tsx`：`radius` 改 0

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | 四个装饰性角标，对读屏隐藏 | `tests/unit/components/post-card.test.tsx` |
| 2 | E2E | TC-US04-15 直角实线框、角标中心压在边框角上、日期在标题右侧 | `tests/e2e/reader-post-card.spec.ts` |
| 3 | E2E | TC-US04-09 悬停上移 3px 且底色变化；减弱动效不移动；触屏不触发 | 同上 |

## 影响范围回归

- 单元 `post-card`；E2E `reader-post-card`、`reader-post-list`、`reader-tags`（chromium + webkit）
- `npm run lint`、`npm run check`

## 结果

- 单元 `post-card` 4 / 4；E2E `reader-post-card`、`reader-post-list`、`reader-tags` chromium 14 / 14、webkit 14 / 14（对 `astro dev` + `reader-fixture` 运行，未用构建产物，避免与并行的 Sprint 14 争用 `dist`）
- `npm run check` 0 错误；`npm run lint` 仅剩 Sprint 12 遗留的 `tests/unit/media/spotify.test.ts` 未使用 `_url`
- 实现中发现：封面跨三行时会把行高撑大，卡片底部多出约 23px → 封面改用负外边距不参与行高、卡片设最小高 174px，TC-US04-05 加了断言
