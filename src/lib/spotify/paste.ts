// 粘贴 Spotify 歌曲（US-14，editor module-spec §1，ADR-012）：识别歌曲链接、插入占位、生成歌曲卡片写法、替换占位。
// 都是纯函数，结果为 Edit，由调用方经 applyEdit 写入（可撤销）
import type { Edit } from "../editor/format-commands";

const TRACK_LINK = /^https:\/\/open\.spotify\.com\/(?:intl-[A-Za-z-]+\/)?track\/([A-Za-z0-9]{22})\/?(?:\?[^\s#]*)?$/;

export interface MusicInfo {
  id: string;
  title: string;
  artist: string;
  cover: string;
}

export const trackUrl = (id: string) => `https://open.spotify.com/track/${id}`;
export const musicPlaceholder = (id: string) => `[正在获取歌曲信息…](${trackUrl(id)})`;

// 整段文本（去首尾空白）是 Spotify 歌曲链接 → 歌曲 id；其余（专辑、歌单、其他站点、夹带文字）→ null
export function parseSpotifyTrackPaste(text: string): string | null {
  return TRACK_LINK.exec(text.trim())?.[1] ?? null;
}

const trailingNewlines = (text: string) => text.length - text.replace(/\n+$/, "").length;
const leadingNewlines = (text: string) => text.length - text.replace(/^\n+/, "").length;

// 光标所在行为空则就地、否则在该行行尾插入；补足换行使占位前后各有一个空行（文首 / 文末不补），光标落在占位之后
export function insertMusicPlaceholder(text: string, cursor: number, id: string): Edit {
  const lineStart = text.lastIndexOf("\n", cursor - 1) + 1;
  const newline = text.indexOf("\n", cursor);
  const lineEnd = newline < 0 ? text.length : newline;
  const at = lineStart === lineEnd ? lineStart : lineEnd;
  const before = text.slice(0, at);
  const after = text.slice(at);
  const lead = before === "" ? "" : "\n".repeat(Math.max(0, 2 - trailingNewlines(before)));
  const trail = after === "" ? "" : "\n".repeat(Math.max(0, 2 - leadingNewlines(after)));
  const placeholder = musicPlaceholder(id);
  const end = at + lead.length + placeholder.length;
  return { from: at, to: at, insert: `${lead}${placeholder}${trail}`, select: [end, end] };
}

const escapeText = (value: string) => value.replace(/[\\[\]]/g, (char) => `\\${char}`);
const escapeTitle = (value: string) => value.replace(/[\\"]/g, (char) => `\\${char}`);

export function musicMarkdown({ id, title, artist, cover }: MusicInfo): string {
  const tooltip = artist ? ` "${escapeTitle(artist)}"` : "";
  return `[${escapeText(title)}](${trackUrl(id)}#cover=${cover}${tooltip})`;
}

// 按占位全文找第一处；作者已删改占位时返回 null，不写入
export function replaceMusicPlaceholder(text: string, id: string, markdown: string): Edit | null {
  const placeholder = musicPlaceholder(id);
  const from = text.indexOf(placeholder);
  return from < 0 ? null : { from, to: from + placeholder.length, insert: markdown };
}
