# 文章中插入 Spotify 歌曲卡片

| 字段 | 值 |
|------|-----|
| 状态 | done（2026-12-03，已发布 8e7ef841） |
| 类型 | Feature 增量 |
| 优先级 | P2-Medium |
| 来源 | 作者（2026-12-03） |
| 日期 | 2026-12-03 |
| 创建者 | miraclehifi |
| Feature | F-001 文章写作（增量，US-14） |
| Sprint | [Sprint 12](../tasks/sprint-12/_index.md) |

## 描述

作者想在文章里推荐音乐。正文 XSS 过滤去掉 `iframe` / `audio`，平台的嵌入播放器贴进来不会显示，目前只能写普通链接。

作者决定（2026-12-03）：

- **只做 Spotify**（不做网易云、QQ 音乐、Apple Music）
- **不需要在文章里播放**：显示本站风格的歌曲卡片（封面、歌名、歌手），点击跳到 Spotify

## 技术验证（2026-12-03，本机 node fetch）

Spotify 歌曲页 `https://open.spotify.com/track/{id}` 的 OG 元数据含全部字段，比 oEmbed 完整（oEmbed 没有歌手）：

| 字段 | 来源 |
|------|------|
| 歌名 | `og:title` |
| 歌手 | `music:musician_description`（多位歌手时多个） |
| 封面 | `og:image`（`https://i.scdn.co/image/{40 位十六进制}`，640×640） |

风险：生产 Worker 从 Cloudflare 出口访问 Spotify 未验证，上线后冒烟确认；页面取不到时退回 oEmbed（只有歌名和封面）。

## 实施方案

见 [ADR-012](../engineering/features/F-001-文章写作/architecture/adr/ADR-012-spotify-music-card.md)：

- 粘贴 Spotify 歌曲链接 → 后台接口取歌曲信息 → 写入自描述链接 `[歌名](https://open.spotify.com/track/{id}#cover={hash} "歌手")`
- 渲染：独占一段的这种链接变成 `MusicCard`（静态 HTML + CSS，不加载脚本，读者页与预览一致）；其他 Markdown 阅读器里是普通链接

## 验收条件

- [x] 粘贴 Spotify 歌曲链接（含 `?si=`、`/intl-xx/` 写法）插入歌曲卡片引用，可撤销
- [x] 取信息失败时退回为普通链接并提示原因
- [x] 读者页与预览显示歌曲卡片：封面、歌名、歌手、"Spotify"，整卡点击跳到歌曲页
- [x] 歌曲信息接口只允许登录作者，只请求 `open.spotify.com`
- [x] 设计稿、规格同步

知识去向：规则 → ADR-012、media api-contract / domain-model §11、markdown / editor module-spec、components.md `MusicCard`、reader-post-detail.md / admin-post-editor.md；测试 → US-14 TC-US14-01–06；实现 → `src/domains/media/spotify.ts`、`src/pages/api/admin/spotify/tracks/[id].ts`、`src/lib/markdown/plugins/music-card.ts`、`src/lib/spotify/`、`global.css` `[data-music-card]`

待上线验证：生产 Worker 访问 Spotify 歌曲页（ADR-012 风险）

## 估算

- **规模**: M（3 个任务）
