import { afterEach, describe, expect, it } from "vitest";
import { curtainTarget } from "../../../src/components/reader/loading-curtain";

// 加载幕布的触发条件（reader-shell.md"加载幕布"，US-01 BH-11）
const at = new URL("https://blog.test/posts?x=1");

// 派发一次真实点击，返回 curtainTarget 的判断结果
const click = (html: string, init: MouseEventInit = {}, before?: (event: Event) => void) => {
  document.body.innerHTML = html;
  let result: string | null = null;
  const listener = (event: MouseEvent) => {
    before?.(event);
    result = curtainTarget(event, at);
    event.preventDefault();
  };
  document.addEventListener("click", listener, { once: true });
  document.querySelector("[data-hit]")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init }));
  return result;
};
const link = (href: string, attrs = "") => `<a data-hit href="${href}" ${attrs}>x</a>`;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("curtainTarget", () => {
  it("站内链接触发，点到链接里的子元素也算", () => {
    expect(click(link("https://blog.test/"))).toBe("https://blog.test/");
    expect(click(`<a href="https://blog.test/posts/hello#top"><b data-hit>x</b></a>`)).toBe("https://blog.test/posts/hello#top");
  });

  it("同页锚点、外链、后台、接口与文件不触发", () => {
    for (const href of [
      "https://blog.test/posts?x=1#a",
      "https://other.test/posts",
      "mailto:a@b.test",
      "https://blog.test/admin",
      "https://blog.test/admin/posts/new",
      "https://blog.test/api/posts",
      "https://blog.test/rss.xml",
      "https://blog.test/img/a.webp",
    ]) {
      expect(click(link(href)), href).toBeNull();
    }
    expect(click("<button data-hit>x</button>")).toBeNull();
  });

  it("新标签页、下载、修饰键、非左键、已被其他脚本处理的点击不触发", () => {
    const href = "https://blog.test/";
    expect(click(link(href, 'target="_blank"'))).toBeNull();
    expect(click(link(href, "download"))).toBeNull();
    expect(click(link(href), { ctrlKey: true })).toBeNull();
    expect(click(link(href), { metaKey: true })).toBeNull();
    expect(click(link(href), { shiftKey: true })).toBeNull();
    expect(click(link(href), { altKey: true })).toBeNull();
    expect(click(link(href), { button: 1 })).toBeNull();
    expect(click(link(href), {}, (event) => event.preventDefault())).toBeNull();
  });
});
