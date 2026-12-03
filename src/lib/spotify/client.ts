// 歌曲信息请求（media api-contract GET /api/admin/spotify/tracks/{id}，US-14）：成功返回歌曲信息；
// 失败返回 { status, message }，文案取接口 error.message，网络错误为"网络中断"；401 由调用方走会话过期
import type { MusicInfo } from "./paste";

export type TrackResult = { ok: true; info: MusicInfo } | { ok: false; status: number; message: string };

const MESSAGE_FAILED = "Spotify 暂时无法访问";
const COVER = /^[0-9a-f]{40}$/;

const isInfo = (value: unknown, id: string): value is MusicInfo => {
  const info = value as Partial<MusicInfo> | null;
  return (
    !!info && info.id === id && typeof info.title === "string" && info.title.trim() !== "" && typeof info.artist === "string" && typeof info.cover === "string" && COVER.test(info.cover)
  );
};

export async function fetchSpotifyTrack(id: string, doFetch: typeof fetch = fetch): Promise<TrackResult> {
  let response: Response;
  try {
    response = await doFetch(`/api/admin/spotify/tracks/${encodeURIComponent(id)}`, { headers: { Accept: "application/json" } });
  } catch {
    return { ok: false, status: 0, message: "网络中断" };
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return isInfo(body, id) ? { ok: true, info: body } : { ok: false, status: 502, message: MESSAGE_FAILED };
  const message = (body as { error?: { message?: string } } | null)?.error?.message;
  return { ok: false, status: response.status, message: message || MESSAGE_FAILED };
}
