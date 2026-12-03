import { describe, expect, it } from "vitest";
import { insertMusicPlaceholder, musicMarkdown, musicPlaceholder, parseSpotifyTrackPaste, replaceMusicPlaceholder } from "../../../src/lib/spotify/paste";

// [TC-US14-06][SC-MUSIC-01][SC-MUSIC-02] 粘贴识别、占位插入 / 替换、Markdown 生成（editor module-spec §1"粘贴 Spotify 歌曲"）
const ID = "4uLU6hMCjMI75M1A2tKUQC";
const P = musicPlaceholder(ID);

describe("parseSpotifyTrackPaste", () => {
  it("歌曲链接（intl 段、查询参数、前后空白）→ id；其余 → null", () => {
    const ok = [
      `https://open.spotify.com/track/${ID}`,
      `  https://open.spotify.com/track/${ID}?si=abc123&utm_source=copy-link \n`,
      `https://open.spotify.com/intl-ja/track/${ID}`,
      `https://open.spotify.com/intl-pt-BR/track/${ID}/`,
    ];
    const no = [
      `http://open.spotify.com/track/${ID}`,
      `https://open.spotify.com/album/${ID}`,
      `https://open.spotify.com/track/${ID}x`,
      "https://open.spotify.com/track/abc",
      `https://example.com/track/${ID}`,
      `https://open.spotify.com.evil.com/track/${ID}`,
      `推荐 https://open.spotify.com/track/${ID}`,
      `spotify:track:${ID}`,
      "",
    ];
    expect([ok.map(parseSpotifyTrackPaste), no.map(parseSpotifyTrackPaste)]).toEqual([ok.map(() => ID), no.map(() => null)]);
  });
});

describe("insertMusicPlaceholder", () => {
  // 返回插入后的全文与光标，便于直接比对
  const apply = (text: string, cursor: number) => {
    const edit = insertMusicPlaceholder(text, cursor, ID);
    const next = text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
    return [next, edit.select?.[0]];
  };

  it("空行就地、否则在该行行尾插入；补足换行使占位前后各有一个空行（文首 / 文末不补）", () => {
    expect([
      apply("", 0),
      apply("a\n\nb", 2),
      apply("第一段文字", 2),
      apply("第一段\n第二行", 1),
      apply("第一段\n\n下一段", 3),
    ]).toEqual([
      [P, P.length],
      [`a\n\n${P}\n\nb`, 3 + P.length],
      [`第一段文字\n\n${P}`, 7 + P.length],
      [`第一段\n\n${P}\n\n第二行`, 5 + P.length],
      [`第一段\n\n${P}\n\n下一段`, 5 + P.length],
    ]);
  });
});

describe("musicMarkdown / replaceMusicPlaceholder", () => {
  const cover = "ab67616d0000b273255e131abc1410833be95673";

  it("歌名转义反斜杠与方括号，歌手转义反斜杠与双引号；无歌手不写 title", () => {
    expect([
      musicMarkdown({ id: ID, title: "Never Gonna Give You Up", artist: "Rick Astley", cover }),
      musicMarkdown({ id: ID, title: "a [b] \\c", artist: 'Freddie "Fred"\\', cover }),
      musicMarkdown({ id: ID, title: "歌", artist: "", cover }),
    ]).toEqual([
      `[Never Gonna Give You Up](https://open.spotify.com/track/${ID}#cover=${cover} "Rick Astley")`,
      `[a \\[b\\] \\\\c](https://open.spotify.com/track/${ID}#cover=${cover} "Freddie \\"Fred\\"\\\\")`,
      `[歌](https://open.spotify.com/track/${ID}#cover=${cover})`,
    ]);
  });

  it("按占位全文定位第一处；找不到返回 null", () => {
    const text = `前\n\n${P}\n\n${P}`;
    expect([replaceMusicPlaceholder(text, ID, "X"), replaceMusicPlaceholder("没有占位", ID, "X")]).toEqual([{ from: 3, to: 3 + P.length, insert: "X" }, null]);
  });
});
