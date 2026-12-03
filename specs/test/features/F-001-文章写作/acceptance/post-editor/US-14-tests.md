# US-14 插入 Spotify 歌曲卡片 验收测试

**US ID**: US-14
**Story**: [story.md](../../../../../product/features/F-001-文章写作/stories/post-editor/US-14-spotify-music-card/story.md)
**Behaviors**: [behaviors.md](../../../../../product/features/F-001-文章写作/stories/post-editor/US-14-spotify-music-card/behaviors.md)
**最后更新**: 2026-12-03
**Version Tag**: v1.0

> 写法规则以 [ADR-012](../../../../../engineering/features/F-001-文章写作/architecture/adr/ADR-012-spotify-music-card.md) 为准。纯函数（粘贴识别、Markdown 生成、页面元数据解析、卡片渲染）在单元层用矩阵覆盖；本文件放需要浏览器 / Worker 参与的行为与代表性断言。

---

## 测试数据策略

| 类别 | 策略 |
|------|------|
| 外部网络 | 都**不访问**真实 Spotify：E2E 用 `page.route` 打桩歌曲信息接口与 `https://i.scdn.co/image/**`（返回小 JPEG）；接口测试替换 `fetch` |
| 页面夹具 | `tests/fixtures/spotify/track.html`：歌曲页 `<head>` 片段（含 HTML 实体、两位歌手）；oEmbed 响应直接写在测试里 |
| 测试文章 | 通过 API 新建草稿，标题前缀 `[E2E-US14]` |

---

## 测试用例列表

| TC ID | covers | 场景 | 类型 | 优先级 |
|-------|--------|------|------|--------|
| TC-US14-01 | SC-MUSIC-01 | 粘贴歌曲链接（`intl-ja`、`?si=`）：占位独立成段 → 卡片引用；预览显示卡片；可撤销 | e2e | P0 |
| TC-US14-02 | SC-MUSIC-02 | 专辑链接、夹带文字按普通文本粘贴，不请求接口 | e2e | P1 |
| TC-US14-03 | SC-MUSIC-03 | 接口 502：占位换成 `<地址>`，提示"Spotify 暂时无法访问" | e2e | P1 |
| TC-US14-04 | SC-MUSIC-04, SC-MUSIC-05 | 卡片渲染矩阵：结构、地址去掉 `#cover=`、读屏名称、无歌手；不符合写法的链接保持普通链接；XSS（歌名含 `<script>`） | unit | P0 |
| TC-US14-05 | SC-MUSIC-06 | 接口：未登录 401、非法 id 400 且不请求外部、页面解析（实体解码、多位歌手）、页面失败退回 oEmbed、封面地址不合法 502、404 | integration | P0 |
| TC-US14-06 | SC-MUSIC-01, SC-MUSIC-02 | 粘贴识别与 Markdown 生成矩阵：`intl-xx`、查询参数、前后空白、非 22 位 id、其他路径；歌名 / 歌手转义、多位歌手 | unit | P0 |

---

## 关键断言

**TC-US14-01**：粘贴后源码依次为占位段、卡片引用段；预览 `[data-music-card]` 的 `href` 为 `https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC`，含 `img[src="https://i.scdn.co/image/ab67…"]`、歌名、歌手；Ctrl+Z 回到占位。

**TC-US14-04**：卡片根为 `a[data-music-card="spotify"]`，`aria-label` = "歌名 - 歌手（Spotify）"（无歌手时"歌名（Spotify）"）；歌名含 `<script>` 时以文本输出。

**TC-US14-05**：fetch 替身只收到 `https://open.spotify.com/track/{id}`（失败后再收到 oEmbed）；返回 `{ id, title, artist, cover }`，`cover` 为 40 位十六进制。

---

## 追溯

| SC-ID | BH | TC |
|-------|----|----|
| SC-MUSIC-01 | BH-01 | TC-US14-01、TC-US14-06 |
| SC-MUSIC-02 | BH-02 | TC-US14-02、TC-US14-06 |
| SC-MUSIC-03 | BH-03 | TC-US14-03 |
| SC-MUSIC-04 | BH-04 | TC-US14-04 |
| SC-MUSIC-05 | BH-05 | TC-US14-04 |
| SC-MUSIC-06 | BH-06 | TC-US14-05 |

**Gap: 无**
