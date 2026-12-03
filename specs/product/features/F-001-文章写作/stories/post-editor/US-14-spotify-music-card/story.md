# 插入 Spotify 歌曲卡片

**US ID**: US-14
**所属分组**: post-editor
**状态**: implemented（Sprint 12）

---

## 1. User Story

**作为** 作者
**我想要** 把 Spotify 歌曲链接粘贴进正文，文章里显示成一张歌曲卡片
**以便于** 推荐音乐时读者一眼看到封面、歌名和歌手，点一下就能去 Spotify 听

---

## 2. 验收标准

1. Given 我复制了 Spotify 歌曲链接 `https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc`
   When 粘贴到源码区
   Then 光标处单独成段插入 `[正在获取歌曲信息…](https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC)`；取到信息后换成 `[Never Gonna Give You Up](https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC#cover=ab67616d0000b273255e131abc1410833be95673 "Rick Astley")`

2. Given 取歌曲信息失败（Spotify 打不开、歌曲不存在、网络中断）
   When 粘贴
   Then 占位换成歌曲页地址（普通链接），提示原因（"Spotify 暂时无法访问" / "Spotify 中没有这首歌" / "网络中断"）

3. Given 正文中某段只有一个带 `#cover=` 的 Spotify 歌曲链接
   When 读者打开文章（或作者看预览）
   Then 这一段显示为歌曲卡片：封面、歌名、歌手、"Spotify"；整张卡片是链接，跳到歌曲页（地址不带 `#cover=`）

4. Given 其他 Spotify 地址（专辑、歌单、歌手）、其他网站链接、夹带文字的链接
   When 粘贴
   Then 按普通文本粘贴

---

## 3. 约束与假设

**约束**:
- 只支持 Spotify 歌曲（`/track/`）；不在文章里播放，不嵌 iframe、不加载 Spotify 脚本（[ADR-012](../../../../../../engineering/features/F-001-文章写作/architecture/adr/ADR-012-spotify-music-card.md)）
- 歌曲信息由后台接口读取歌曲页 OG 元数据（浏览器跨域读不了）；不建表、不写 R2
- 封面直接引用 Spotify 图片 CDN `i.scdn.co`，不转存
- 写法在其他 Markdown 阅读器里退化为普通链接（链接文字为歌名，悬停提示为歌手）

**假设**:
- 一次粘贴只含一个链接；文字中夹带的链接按普通文本粘贴
- 读者页构建时不访问 Spotify：卡片内容全部来自 Markdown

---

## 4. 相关文档

- [Behaviors](./behaviors.md)
- [Backlog：spotify-music-card](../../../../../../backlog/spotify-music-card.md)

---

## 变更历史

| 日期 | 版本 | 变更内容 | 作者 |
|------|------|----------|------|
| 2026-12-03 | 1.0 | 初始版本 | miraclehifi |
