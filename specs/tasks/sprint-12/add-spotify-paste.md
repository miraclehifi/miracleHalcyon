# 任务：粘贴 Spotify 歌曲链接

**Sprint**: 12 · **类别**: FRONTEND · **架构层级**: 表现层 · **状态**: completed（2026-12-03）
**来源**: US-14 BH-01–BH-03；规格 editor module-spec §1"粘贴 Spotify 歌曲"、admin-post-editor.md"粘贴 Spotify 歌曲"

## 变更点

- `src/lib/spotify/paste.ts`：`parseSpotifyTrackPaste`、`insertMusicPlaceholder`、`musicMarkdown`、`replaceMusicPlaceholder`
- `src/lib/spotify/client.ts`：`fetchSpotifyTrack(id)`（错误文案取接口 message，网络错误"网络中断"）
- `MarkdownEditor`：粘贴处理在 Afilmory 之后识别 Spotify 歌曲链接

## 测试清单

| # | 层级 | 测试 | 文件 |
|---|------|------|------|
| 1 | 单元 | TC-US14-06 粘贴识别与 Markdown 生成、占位插入 / 替换矩阵 | `tests/unit/editor/spotify-paste.test.ts` |
| 2 | E2E | TC-US14-01 粘贴 → 占位 → 卡片引用，预览卡片，可撤销 | `tests/e2e/music-card.spec.ts` |
| 3 | E2E | TC-US14-02 专辑链接 / 夹带文字按普通文本粘贴 | 同上 |
| 4 | E2E | TC-US14-03 接口 502 → 链接 + 错误提示 | 同上 |

## 影响范围回归

- E2E `afilmory-photos`、`editor-image-paste`（粘贴处理共用，chromium + webkit）
- `npm run lint`、`npm run check`

## 结果

- 测试清单：`spotify-paste.test.ts` 5 / 5；TC-US14-01–03 chromium + webkit 通过
- 设计修正：占位插入规则改为"补足换行使占位前后各有一个空行"（原"空行就地插入不加空行"会与相邻文字连成一段、不显示卡片），同步 US-14 BH-01
- 波及：`afilmory-photos`、`editor-image-paste`、`editor-preview` chromium + webkit，与本 Sprint 新用例合计 38 / 38
