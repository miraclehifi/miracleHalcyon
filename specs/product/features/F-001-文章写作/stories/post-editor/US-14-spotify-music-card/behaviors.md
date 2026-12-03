# US-14 插入 Spotify 歌曲卡片 - Behaviors

## Behavior 列表

| ID | SC-ID | 场景 | 类型 |
|----|-------|------|------|
| BH-01 | SC-MUSIC-01 | 粘贴歌曲链接，占位后换成歌曲卡片引用 | 正常 |
| BH-02 | SC-MUSIC-02 | 非歌曲链接、夹带文字按普通文本粘贴 | 边界 |
| BH-03 | SC-MUSIC-03 | 取信息失败退回普通链接并提示 | 错误 |
| BH-04 | SC-MUSIC-04 | 读者页 / 预览显示歌曲卡片 | UI |
| BH-05 | SC-MUSIC-05 | 不符合写法的链接不变成卡片 | 边界 |
| BH-06 | SC-MUSIC-06 | 歌曲信息接口只允许登录作者、只请求 Spotify | 安全 |

---

## BH-01: 粘贴歌曲链接，占位后换成歌曲卡片引用

**SC-ID**: SC-MUSIC-01

```gherkin
Given 我在写文章页，源码区光标在一行文字的中间
  And 剪贴板文本为 "https://open.spotify.com/intl-ja/track/4uLU6hMCjMI75M1A2tKUQC?si=abc123"（前后可有空白）
When 我粘贴
Then 在光标所在行之后单独成段插入 "[正在获取歌曲信息…](https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC)"（前后各空一行，原行不拆开）
  And 歌曲信息返回后占位被替换为 "[Never Gonna Give You Up](https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC#cover=ab67616d0000b273255e131abc1410833be95673 "Rick Astley")"
  And 替换可撤销
```

- 光标在空行时就地插入；无论哪种情况都补足换行，保证占位前后各有一个空行（文首 / 文末不补），否则会与相邻文字连成一段、不显示为卡片
- 地址统一为 `https://open.spotify.com/track/{id}`：去掉 `intl-xx` 段与查询参数
- 歌名中的 `\`、`[`、`]`，歌手中的 `\`、`"` 转义；多位歌手用"、"连接；没有歌手时不写悬停提示
- 等待期间作者删改了占位：返回后不写入

## BH-02: 非歌曲链接、夹带文字按普通文本粘贴

**SC-ID**: SC-MUSIC-02

```gherkin
Given 剪贴板文本为以下任一
  | https://open.spotify.com/album/6N9PS4QXF1D0OWPk0Sxtb4 |
  | https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M |
  | https://example.com/track/4uLU6hMCjMI75M1A2tKUQC |
  | 推荐 https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC |
  | https://open.spotify.com/track/abc（id 不是 22 位） |
When 我粘贴
Then 按普通文本原样粘贴，不请求接口
```

## BH-03: 取信息失败退回普通链接并提示

**SC-ID**: SC-MUSIC-03

```gherkin
Given 我粘贴了歌曲链接
When 接口返回 404 / 502，或网络中断
Then 占位替换为 "<https://open.spotify.com/track/{id}>"
  And 弹出错误提示："Spotify 中没有这首歌" / "Spotify 暂时无法访问" / "网络中断"
When 接口返回 401
Then 走会话过期流程（本地暂存后跳登录），占位不改
```

## BH-04: 读者页 / 预览显示歌曲卡片

**SC-ID**: SC-MUSIC-04

```gherkin
Given 正文某段只有 "[Never Gonna Give You Up](https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC#cover=ab67616d0000b273255e131abc1410833be95673 "Rick Astley")"
When 读者打开文章，或作者看预览
Then 这一段显示为歌曲卡片：64×64 封面、歌名、歌手、右侧 "Spotify" 与外链图标
  And 整张卡片是一个链接，地址为 "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"，读屏名称为 "Never Gonna Give You Up - Rick Astley（Spotify）"
  And 封面图片为装饰（alt 为空），懒加载；封面加载失败时显示 surface-sunken 底的占位
  And 卡片不缩进、不参与首字下沉
```

## BH-05: 不符合写法的链接不变成卡片

**SC-ID**: SC-MUSIC-05

```gherkin
Given 以下任一写法
  | 链接与其他文字在同一段 |
  | 一段里有两个歌曲链接 |
  | 没有 #cover= 的歌曲链接 |
  | #cover= 不是 40 位十六进制 |
  | 地址不是 https://open.spotify.com/track/{22 位} |
When 渲染
Then 按普通链接显示
```

## BH-06: 歌曲信息接口只允许登录作者、只请求 Spotify

**SC-ID**: SC-MUSIC-06

```gherkin
Given 未登录
When 请求 GET /api/admin/spotify/tracks/{id}
Then 401
Given 已登录，id 不是 22 位字母数字
Then 400，不发出外部请求
Given 已登录，id 合法
Then 服务端只请求 "https://open.spotify.com/track/{id}"（失败时退回 "https://open.spotify.com/oembed?url=…"），10 秒超时
  And 封面地址不是 "https://i.scdn.co/image/{40 位十六进制}" 时视为上游异常（502）
```

---

## 变更历史

| 日期 | 版本 | 变更内容 | 作者 |
|------|------|----------|------|
| 2026-12-03 | 1.0 | 初始版本 | miraclehifi |
