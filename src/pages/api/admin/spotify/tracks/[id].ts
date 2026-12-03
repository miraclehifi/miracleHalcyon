// GET /api/admin/spotify/tracks/{id}（media api-contract，F-001 US-14，ADR-012）：读取一首 Spotify 歌曲的歌名、歌手、封面。
// 会话已由 middleware 校验；服务端只请求 open.spotify.com 的歌曲页与 oEmbed
import type { APIRoute } from "astro";
import { SpotifyNotFoundError, SpotifyValidationError, fetchSpotifyTrack } from "../../../../../domains/media/spotify";
import { jsonError } from "../../../../../lib/api/errors";

export const prerender = false;

export interface SpotifyTrackHandlerDeps {
  fetch?: typeof fetch;
}

export function createSpotifyTrackHandler(deps: SpotifyTrackHandlerDeps = {}): APIRoute {
  return async ({ params }) => {
    try {
      return Response.json(await fetchSpotifyTrack(params.id ?? "", { fetch: deps.fetch }));
    } catch (error) {
      if (error instanceof SpotifyValidationError) return jsonError(400, error.code, "歌曲编号格式不正确");
      if (error instanceof SpotifyNotFoundError) return jsonError(404, error.code, "Spotify 中没有这首歌");
      console.error("spotify track failed", error);
      return jsonError(502, "UPSTREAM_UNAVAILABLE", "Spotify 暂时无法访问");
    }
  };
}

export const GET: APIRoute = (context) => createSpotifyTrackHandler()(context);
