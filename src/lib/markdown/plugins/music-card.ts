// 歌曲卡片（markdown module-spec §2 rehypeMusicCards，ADR-012，F-001 US-14）：段落中只有一个 Spotify 歌曲链接、
// 地址带 #cover={40 位十六进制} 时，换成整卡链接 a[data-music-card]（封面、歌名、歌手、"Spotify"）。
// 在 sanitize 之后执行：地址由校验过的 id / hash 重新拼出，歌名与歌手只作文本节点输出，不引入可注入内容
import type { Element, ElementContent, Root } from "hast";
import { visit } from "unist-util-visit";

const CARD_HREF = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})#cover=([0-9a-f]{40})$/;
const COVER_SIZE = 64;

const textOf = (node: ElementContent): string =>
  node.type === "text" ? node.value : node.type === "element" ? node.children.map(textOf).join("") : "";

const span = (attribute: string, text: string): Element => ({
  type: "element",
  tagName: "span",
  properties: { [attribute]: "" },
  children: [{ type: "text", value: text }],
});

function onlyLink(paragraph: Element): Element | null {
  const meaningful = paragraph.children.filter((child) => !(child.type === "text" && child.value.trim() === ""));
  const [link] = meaningful;
  return meaningful.length === 1 && link.type === "element" && link.tagName === "a" ? link : null;
}

export function rehypeMusicCards() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "p" || index === undefined || !parent) return;
      const link = onlyLink(node);
      const match = link && typeof link.properties?.href === "string" ? CARD_HREF.exec(link.properties.href) : null;
      if (!link || !match) return;
      const [, id, cover] = match;
      const title = textOf(link).trim();
      const artist = typeof link.properties.title === "string" ? link.properties.title.trim() : "";
      const card: Element = {
        type: "element",
        tagName: "a",
        properties: {
          href: `https://open.spotify.com/track/${id}`,
          className: ["not-prose"],
          dataMusicCard: "spotify",
          ariaLabel: `${artist ? `${title} - ${artist}` : title}（Spotify）`,
        },
        children: [
          {
            type: "element",
            tagName: "img",
            properties: { src: `https://i.scdn.co/image/${cover}`, alt: "", width: COVER_SIZE, height: COVER_SIZE, loading: "lazy", dataMusicCover: "" },
            children: [],
          },
          {
            type: "element",
            tagName: "span",
            properties: { dataMusicText: "" },
            children: [span("dataMusicTitle", title), ...(artist ? [span("dataMusicArtist", artist)] : [])],
          },
          span("dataMusicSource", "Spotify"),
        ],
        position: node.position, // 预览同步滚动按源码位置输出 data-line
      };
      parent.children[index] = card;
    });
  };
}
