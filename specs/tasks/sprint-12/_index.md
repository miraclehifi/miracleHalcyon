# Sprint 12：Spotify 歌曲卡片

**状态**: completed（2026-12-03，已发布 8e7ef841）
**创建**: 2026-12-03
**Feature**: F-001 文章写作（增量 US-14，[Backlog: spotify-music-card](../../backlog/spotify-music-card.md)）
**规划方式**: 增量 SDD（Story / Behaviors / 验收 / UI / ADR-012 / 契约已完成）

> 目标：粘贴 Spotify 歌曲链接插入歌曲卡片，读者页与预览显示封面、歌名、歌手，点击跳到 Spotify。
> 粒度按 [`.claude/rules/tasks.md`](../../../.claude/rules/tasks.md)。测试执行：只跑本任务测试文件与直接波及的已有测试；E2E 补跑 chromium + webkit。

## 任务索引

| # | Task | 名称 | 类别 | 架构层级 | 依赖 | 状态 |
|---|------|------|------|---------|------|------|
| 1 | [add-spotify-track-api](add-spotify-track-api.md) | 歌曲信息接口 `GET /api/admin/spotify/tracks/{id}`（歌曲页 OG → oEmbed 兜底） | API | 领域 + 接口层 | — | completed |
| 2 | [render-music-cards](render-music-cards.md) | `rehypeMusicCards` + 卡片样式：读者页与预览显示歌曲卡片 | FRONTEND | 领域 + 表现层 | — | completed |
| 3 | [add-spotify-paste](add-spotify-paste.md) | 写文章页粘贴 Spotify 歌曲链接：占位 → 卡片引用，失败退回链接 | FRONTEND | 表现层 | 1、2 | completed |

## DoD（Sprint 级）

- [x] 任务全部 completed，测试清单全部通过
- [x] `npm run lint`、`npm run check` 通过；波及的单测、E2E（chromium + webkit）通过
- [x] Backlog 验收条件勾选
