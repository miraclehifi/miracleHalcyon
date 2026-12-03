// Spotify 歌曲信息（media domain-model §11，ADR-012，F-001 US-14）：读歌曲页 OG 元数据，取歌名、歌手、封面；
// 歌曲页失败时退回 oEmbed（没有歌手）。只读外部，不建表、不写 R2

export interface SpotifyTrackInfo {
  id: string;
  title: string;
  artist: string; // 多位歌手用"、"连接；oEmbed 兜底时为空串
  cover: string; // i.scdn.co/image/ 后的 40 位十六进制
}

type TrackFields = Omit<SpotifyTrackInfo, "id">;

export class SpotifyValidationError extends Error {
  readonly code = "VALIDATION_FAILED";
}
export class SpotifyNotFoundError extends Error {
  readonly code = "NOT_FOUND";
}
export class SpotifyUpstreamError extends Error {
  readonly code = "UPSTREAM_UNAVAILABLE";
}

export const SPOTIFY_TRACK_ID = /^[A-Za-z0-9]{22}$/;
const COVER_URL = /^https:\/\/i\.scdn\.co\/image\/([0-9a-f]{40})$/;
const META_TAG = /<meta\b[^>]*>/gi;
const ATTRIBUTE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const DEFAULT_TIMEOUT_MS = 10_000;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const trackUrl = (id: string) => `https://open.spotify.com/track/${id}`;

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

function metaValues(html: string): Map<string, string[]> {
  const values = new Map<string, string[]>();
  for (const [tag] of html.matchAll(META_TAG)) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(ATTRIBUTE)) attributes.set(match[1].toLowerCase(), match[2] ?? match[3] ?? "");
    const key = attributes.get("property") ?? attributes.get("name");
    const content = attributes.get("content");
    if (!key || content === undefined) continue;
    values.set(key, [...(values.get(key) ?? []), decodeEntities(content).trim()]);
  }
  return values;
}

const coverOf = (value: unknown): string | null => (typeof value === "string" ? (COVER_URL.exec(value.trim())?.[1] ?? null) : null);

export function parseSpotifyTrackPage(html: string): TrackFields | null {
  const meta = metaValues(html);
  const title = meta.get("og:title")?.[0];
  const cover = coverOf(meta.get("og:image")?.[0]);
  if (!title || !cover) return null;
  const artist = (meta.get("music:musician_description") ?? []).filter(Boolean).join("、");
  return { title, artist, cover };
}

export function parseSpotifyOEmbed(json: unknown): TrackFields | null {
  if (typeof json !== "object" || json === null) return null;
  const { title, thumbnail_url: thumbnail } = json as { title?: unknown; thumbnail_url?: unknown };
  const cover = coverOf(thumbnail);
  if (typeof title !== "string" || !title.trim() || !cover) return null;
  return { title: title.trim(), artist: "", cover };
}

export interface FetchSpotifyDeps {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

// 返回解析结果；404 返回 "not-found"；其余失败返回 null
async function attempt<T>(doFetch: typeof fetch, url: string, timeoutMs: number, parse: (response: Response) => Promise<T | null>): Promise<T | "not-found" | null> {
  try {
    const response = await doFetch(url, { headers: { Accept: "text/html,application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    if (response.status !== 200) {
      await response.body?.cancel();
      return response.status === 404 ? "not-found" : null;
    }
    return await parse(response);
  } catch {
    return null;
  }
}

export async function fetchSpotifyTrack(id: string, { fetch: doFetch = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }: FetchSpotifyDeps = {}): Promise<SpotifyTrackInfo> {
  if (!SPOTIFY_TRACK_ID.test(id)) throw new SpotifyValidationError("歌曲编号格式不正确");
  const page = await attempt(doFetch, trackUrl(id), timeoutMs, async (response) => parseSpotifyTrackPage(await response.text()));
  if (page && page !== "not-found") return { id, ...page };
  const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl(id))}`;
  const oembed = await attempt(doFetch, oembedUrl, timeoutMs, async (response) => parseSpotifyOEmbed(await response.json().catch(() => null)));
  if (oembed && oembed !== "not-found") return { id, ...oembed };
  if (page === "not-found" && oembed === "not-found") throw new SpotifyNotFoundError("Spotify 中没有这首歌");
  throw new SpotifyUpstreamError("Spotify 暂时无法访问");
}
