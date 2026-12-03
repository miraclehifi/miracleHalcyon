import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../../../src/lib/markdown/render";

// [TC-US14-04][SC-MUSIC-04][SC-MUSIC-05] rehypeMusicCards（markdown module-spec §2，ADR-012）：预览与读者页同一插件
const ID = "4uLU6hMCjMI75M1A2tKUQC";
const COVER = "ab67616d0000b273255e131abc1410833be95673";
const LINK = `https://open.spotify.com/track/${ID}#cover=${COVER}`;

async function cardOf(markdown: string) {
  const { html } = await renderMarkdown(markdown);
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  return { html, doc, card: doc.querySelector<HTMLAnchorElement>("a[data-music-card]") };
}

describe("歌曲卡片", () => {
  it("独占一段的卡片写法 → 卡片：地址去掉片段、封面、歌名、歌手、读屏名称", async () => {
    const { doc, card } = await cardOf(`前一段\n\n[Never Gonna Give You Up](${LINK} "Rick Astley")\n\n后一段`);
    const img = card?.querySelector("img");
    expect({
      href: card?.getAttribute("href"),
      kind: card?.dataset.musicCard,
      cls: card?.className,
      label: card?.getAttribute("aria-label"),
      title: card?.querySelector("[data-music-title]")?.textContent,
      artist: card?.querySelector("[data-music-artist]")?.textContent,
      source: card?.querySelector("[data-music-source]")?.textContent,
      img: img && { src: img.getAttribute("src"), alt: img.getAttribute("alt"), loading: img.getAttribute("loading"), w: img.getAttribute("width"), h: img.getAttribute("height") },
      parent: card?.parentElement?.tagName,
      paragraphs: [...doc.body.querySelectorAll(":scope > p")].map((p) => p.textContent),
    }).toEqual({
      href: `https://open.spotify.com/track/${ID}`,
      kind: "spotify",
      cls: "not-prose",
      label: "Never Gonna Give You Up - Rick Astley（Spotify）",
      title: "Never Gonna Give You Up",
      artist: "Rick Astley",
      source: "Spotify",
      img: { src: `https://i.scdn.co/image/${COVER}`, alt: "", loading: "lazy", w: "64", h: "64" },
      parent: "BODY",
      paragraphs: ["前一段", "后一段"],
    });
  });

  it("没有歌手：不输出歌手行，读屏名称只有歌名", async () => {
    const { card } = await cardOf(`[Never Gonna Give You Up](${LINK})`);
    expect([card?.getAttribute("aria-label"), card?.querySelector("[data-music-artist]")]).toEqual(["Never Gonna Give You Up（Spotify）", null]);
  });

  it("不符合写法：保持普通链接", async () => {
    const cases = [
      `推荐 [歌](${LINK})`,
      `[一](${LINK}) [二](${LINK})`,
      `[歌](https://open.spotify.com/track/${ID})`,
      `[歌](https://open.spotify.com/track/${ID}#cover=xyz)`,
      `[歌](https://open.spotify.com/album/${ID}#cover=${COVER})`,
      `[歌](https://example.com/track/${ID}#cover=${COVER})`,
      `[歌](http://open.spotify.com/track/${ID}#cover=${COVER})`,
    ];
    for (const markdown of cases) {
      const { card, doc } = await cardOf(markdown);
      expect([card, doc.querySelectorAll("a").length > 0], markdown).toEqual([null, true]);
    }
  });

  it("歌名、歌手里的 HTML 以文本输出", async () => {
    const { html, doc, card } = await cardOf(`[<script>alert(1)</script>坏歌](${LINK} "<img src=x onerror=alert(1)>")`);
    expect([html.includes("<script"), doc.querySelectorAll("script, [onerror]").length, doc.querySelectorAll("img").length, card?.querySelector("[data-music-artist]")?.textContent]).toEqual([
      false,
      0,
      1,
      "<img src=x onerror=alert(1)>",
    ]);
  });

  it("预览：卡片带 data-line（同步滚动）", async () => {
    const { html } = await renderMarkdown(`第一行\n\n[歌](${LINK})`, { sourceMap: true });
    expect(html).toMatch(/<a[^>]*data-line="3"[^>]*data-music-card|<a[^>]*data-music-card[^>]*data-line="3"/);
  });
});
