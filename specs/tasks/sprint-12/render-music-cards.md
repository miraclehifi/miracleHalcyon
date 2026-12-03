# 任务：渲染歌曲卡片

**Sprint**: 12 · **类别**: FRONTEND · **架构层级**: 领域 + 表现层 · **状态**: completed（2026-12-03）
**来源**: US-14 BH-04、BH-05；规格 markdown module-spec `rehypeMusicCards`、components.md `MusicCard`、reader-post-detail.md"歌曲卡片"

## 变更点

- `src/lib/markdown/plugins/music-card.ts`：`rehypeMusicCards`，接入 `render.ts`（`rehypeQuoteAttribution` 之后）
- `src/styles/global.css`：`[data-music-card]` 样式（默认 / 悬停 / < 768px）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | TC-US14-04 渲染矩阵：卡片结构与属性、无歌手、不符合写法保持链接、XSS | `tests/unit/markdown/music-card.test.ts` |
| 2 | E2E | 预览显示卡片（源码直接写卡片写法）：链接地址、封面、歌名、歌手、宽度 ≤ 520 | `tests/e2e/music-card.spec.ts` |

## 影响范围回归

- `tests/unit/markdown/` 全部（渲染链变化）、`tests/integration/markdown/isomorphic.test.ts`
- E2E `editor-preview`（chromium + webkit）；`npm run test:build`
- `npm run lint`、`npm run check`

## 结果

- 测试清单：`music-card.test.ts` 5 / 5（首版 XSS 断言按字符串查找"onerror="，命中了已转义的文本，改为检查 DOM）；TC-US14-04 chromium + webkit 通过
- 波及：`tests/unit/markdown`、`tests/integration/markdown` 全部通过；`editor-preview` chromium + webkit 通过；`npm run test:build` 19 / 19
- 视觉：预览中亮色 / 悬停 / 暗色截图与设计稿一致
