# ADR-012：Spotify 歌曲卡片的取信息与写法

**状态**: accepted
**日期**: 2026-12-03
**相关**: US-14、[Backlog: spotify-music-card](../../../../../backlog/spotify-music-card.md)、ADR-005（自描述图片写法）、ADR-010（外链照片）

## 背景

作者要在文章里推荐 Spotify 歌曲，不需要播放。正文 XSS 过滤去掉 iframe，读者页构建时不应访问外部服务（ADR-007），所以卡片所需信息必须在写作时取到并写进 Markdown。

## 决策

### 1. 取信息：后台接口读歌曲页 OG 元数据

`GET /api/admin/spotify/tracks/{id}`（需登录）请求 `https://open.spotify.com/track/{id}`，从 `<meta>` 读取：

| 字段 | 来源 |
|------|------|
| `title` | `og:title` |
| `artist` | 全部 `music:musician_description`，用"、"连接；没有时为空 |
| `cover` | `og:image` 必须匹配 `https://i.scdn.co/image/{40 位十六进制}`，返回其中的 40 位 |

页面失败（非 200、取不到 `og:title` / `og:image`）时退回 oEmbed `https://open.spotify.com/oembed?url=…`（`title`、`thumbnail_url`；没有歌手）。404 → "Spotify 中没有这首歌"；其他失败 → 502"Spotify 暂时无法访问"。10 秒超时。

不用 oEmbed 作为主来源：它没有歌手字段。

### 2. 写法：自描述链接

```markdown
[歌名](https://open.spotify.com/track/{id}#cover={40 位十六进制} "歌手")
```

- 渲染为卡片的条件：段落中**只有**这一个链接，地址匹配 `^https://open\.spotify\.com/track/[A-Za-z0-9]{22}#cover=[0-9a-f]{40}$`
- 卡片链接地址去掉片段；封面 `https://i.scdn.co/image/{hash}`
- 其他 Markdown 阅读器里是普通链接（文字为歌名，悬停为歌手），点击仍能到歌曲页（片段被忽略）

### 3. 渲染：sanitize 之后的 rehype 插件

`rehypeMusicCards` 在 `rehypeAfterSanitize` 之后执行，生成固定结构的 `a[data-music-card]`（见 markdown module-spec）。所有输出由校验过的 id / hash 和文本节点拼成，不引入用户 HTML。读者页与预览同一渲染器，卡片样式为全局 CSS，无脚本。

## 备选

| 方案 | 不选原因 |
|------|---------|
| 放行 Spotify iframe | 作者不需要播放；第三方脚本与追踪、加载慢、样式不统一 |
| 构建时取信息 | 构建依赖外部服务，失败会拖垮整站构建 |
| 封面转存 R2 | 增加存储与清理（F-006）负担；`i.scdn.co` 允许外链 |

## 后果

- 正面：卡片零脚本，读者页构建不访问外部；写法可读、可手改
- 负面：Spotify 改版 OG 字段时接口失效（退回 oEmbed 兜底，仍失败则插普通链接）；封面依赖 Spotify CDN 可用
- 风险：生产 Worker 出口访问 Spotify 未验证，上线冒烟确认
