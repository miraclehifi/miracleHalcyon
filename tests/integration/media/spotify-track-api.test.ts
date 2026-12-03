import type { APIContext } from "astro";
import { describe, expect, it, vi } from "vitest";
import { createAuthMiddleware } from "../../../src/middleware";
import { createSpotifyTrackHandler } from "../../../src/pages/api/admin/spotify/tracks/[id]";
import page from "../../fixtures/spotify/track.html?raw";

// GET /api/admin/spotify/tracks/{id}（media api-contract，US-14 TC-US14-05）。不访问真实 Spotify：替换 fetch
const SITE = "http://localhost:4321";
const ID = "7hQJA50XrCWABAu5v6QZ4i";

async function call(id: string, fetch: typeof globalThis.fetch) {
  const request = new Request(`${SITE}/api/admin/spotify/tracks/${id}`);
  const response = await createSpotifyTrackHandler({ fetch })({ request, url: new URL(request.url), params: { id } } as unknown as APIContext);
  return { status: response.status, body: (await response.json()) as Record<string, unknown> & { error?: { code: string; message: string } } };
}

describe("GET /api/admin/spotify/tracks/{id}", () => {
  it("[TC-US14-05 #1] 未登录：middleware 返回 401，不进入处理", async () => {
    const middleware = createAuthMiddleware({ getSession: async () => null, siteOrigin: SITE, now: () => new Date() });
    const request = new Request(`${SITE}/api/admin/spotify/tracks/${ID}`);
    const context = { request, url: new URL(request.url), cookies: { get: () => undefined }, locals: {} } as unknown as APIContext;
    let reached = false;
    const response = (await middleware(context, async () => {
      reached = true;
      return new Response("ok");
    })) as Response;
    expect([response.status, reached]).toEqual([401, false]);
  });

  it("[TC-US14-05 #2] 非法 id：400，不请求外部", async () => {
    const fetch = vi.fn();
    const { status, body } = await call("abc", fetch);
    expect([status, body.error?.code, body.error?.message, fetch.mock.calls.length]).toEqual([400, "VALIDATION_FAILED", "歌曲编号格式不正确", 0]);
  });

  it("[TC-US14-05 #3] 200：返回歌名、歌手、封面", async () => {
    const { status, body } = await call(ID, vi.fn(async () => new Response(page)));
    expect([status, body]).toEqual([200, { id: ID, title: "Don't Stop Me Now & More", artist: 'Queen、Freddie "Fred" Mercury', cover: "ab67616d0000b2737c39dd133836c2c1c87e34d6" }]);
  });

  it("[TC-US14-05 #4] 404 与 502 的文案", async () => {
    const notFound = await call(ID, vi.fn(async () => new Response("", { status: 404 })));
    const down = await call(ID, vi.fn(async () => new Response("", { status: 503 })));
    expect([notFound.status, notFound.body.error?.message, down.status, down.body.error?.message]).toEqual([404, "Spotify 中没有这首歌", 502, "Spotify 暂时无法访问"]);
  });
});
