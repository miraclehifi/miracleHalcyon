import { describe, expect, it, vi } from "vitest";
import {
  SpotifyNotFoundError,
  SpotifyUpstreamError,
  SpotifyValidationError,
  fetchSpotifyTrack,
  parseSpotifyOEmbed,
  parseSpotifyTrackPage,
} from "../../../src/domains/media/spotify";
import page from "../../fixtures/spotify/track.html?raw";

// Spotify 歌曲信息（media domain-model §11，US-14，ADR-012）。不访问真实 Spotify
const ID = "7hQJA50XrCWABAu5v6QZ4i";
const COVER = "ab67616d0000b2737c39dd133836c2c1c87e34d6";
const OEMBED = { title: "Don't Stop Me Now", thumbnail_url: `https://i.scdn.co/image/${COVER}`, provider_name: "Spotify" };

describe("parseSpotifyTrackPage", () => {
  // [MEDIA-UT-15] 实体解码、两位歌手用"、"连接、content 在 property 之前也能读；缺 og:image、封面域名不对 → null
  it("解析夹具页；缺字段或封面不合法时为 null", () => {
    const withoutImage = page.replace(/<meta content="https:\/\/i\.scdn\.co[^>]*>/, "");
    const otherHost = page.replace("https://i.scdn.co/image/", "https://evil.example/image/");
    const noTitle = page.replace(/<meta property="og:title"[^>]*>/, "");
    expect({
      page: parseSpotifyTrackPage(page),
      withoutImage: parseSpotifyTrackPage(withoutImage),
      otherHost: parseSpotifyTrackPage(otherHost),
      noTitle: parseSpotifyTrackPage(noTitle),
    }).toEqual({
      page: { title: "Don't Stop Me Now & More", artist: 'Queen、Freddie "Fred" Mercury', cover: COVER },
      withoutImage: null,
      otherHost: null,
      noTitle: null,
    });
  });

  it("oEmbed：取歌名与封面，歌手为空；字段不合法为 null", () => {
    expect([
      parseSpotifyOEmbed(OEMBED),
      parseSpotifyOEmbed({ ...OEMBED, thumbnail_url: "https://i.scdn.co/image/xyz" }),
      parseSpotifyOEmbed({ ...OEMBED, title: "  " }),
      parseSpotifyOEmbed(null),
    ]).toEqual([{ title: "Don't Stop Me Now", artist: "", cover: COVER }, null, null, null]);
  });
});

const respond = (body: string, status = 200) => new Response(body, { status });

describe("fetchSpotifyTrack", () => {
  // [MEDIA-UT-16]
  it("非法 id：抛校验错误，不请求外部", async () => {
    const fetch = vi.fn();
    for (const id of ["abc", `${ID}x`, "../../../../etc/passwdxx", "7hQJA50XrCWABAu5v6QZ4-"]) {
      await expect(fetchSpotifyTrack(id, { fetch })).rejects.toBeInstanceOf(SpotifyValidationError);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("歌曲页可用：只请求歌曲页", async () => {
    const fetch = vi.fn(async (_url: string | URL | Request) => respond(page));
    await expect(fetchSpotifyTrack(ID, { fetch })).resolves.toEqual({ id: ID, title: "Don't Stop Me Now & More", artist: 'Queen、Freddie "Fred" Mercury', cover: COVER });
    expect(fetch.mock.calls.map((call) => String(call[0]))).toEqual([`https://open.spotify.com/track/${ID}`]);
  });

  it("歌曲页失败或解析不出：退回 oEmbed（歌手为空）", async () => {
    for (const first of [respond("", 500), respond("<html></html>")]) {
      const fetch = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(respond(JSON.stringify(OEMBED)));
      await expect(fetchSpotifyTrack(ID, { fetch })).resolves.toEqual({ id: ID, title: "Don't Stop Me Now", artist: "", cover: COVER });
      expect(String(fetch.mock.calls[1][0])).toBe(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${ID}`)}`);
    }
  });

  it("两处都 404：NotFound；网络错误或其他失败：Upstream", async () => {
    const notFound = vi.fn(async () => respond("", 404));
    await expect(fetchSpotifyTrack(ID, { fetch: notFound })).rejects.toBeInstanceOf(SpotifyNotFoundError);
    const broken = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(fetchSpotifyTrack(ID, { fetch: broken })).rejects.toBeInstanceOf(SpotifyUpstreamError);
    const mixed = vi.fn().mockResolvedValueOnce(respond("", 404)).mockResolvedValueOnce(respond("", 500));
    await expect(fetchSpotifyTrack(ID, { fetch: mixed })).rejects.toBeInstanceOf(SpotifyUpstreamError);
  });
});
