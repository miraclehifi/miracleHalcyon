# 任务：歌曲信息接口

**Sprint**: 12 · **类别**: API · **架构层级**: 领域 + 接口层 · **状态**: completed（2026-12-03）
**来源**: US-14 BH-06；规格 media api-contract `GET /api/admin/spotify/tracks/{id}`、domain-model §11、ADR-012

## 变更点

- `src/domains/media/spotify.ts`：`parseSpotifyTrackPage`、`parseSpotifyOEmbed`、`fetchSpotifyTrack` 与三个错误类
- `src/pages/api/admin/spotify/tracks/[id].ts`：`createSpotifyTrackHandler({ fetch })`，错误映射 400 / 404 / 502
- 夹具 `tests/fixtures/spotify/track.html`（oEmbed 响应直接写在测试里）

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | MEDIA-UT-15 页面解析（实体、两位歌手、属性顺序、缺字段、封面域名） | `tests/unit/media/spotify.test.ts` |
| 2 | 单元 | MEDIA-UT-16 `fetchSpotifyTrack`（非法 id、页面、oEmbed 兜底、404、网络错误） | 同上 |
| 3 | 集成 | MEDIA-UT-17 / TC-US14-05 路由：未登录 401、400、200、404、502 | `tests/integration/media/spotify-track-api.test.ts` |

## 影响范围回归

- 新增代码，无已有调用方；`npm run lint`、`npm run check`

## 结果

- 测试清单：`spotify.test.ts` 6 / 6、`spotify-track-api.test.ts` 4 / 4；`lint`、`check` 通过
