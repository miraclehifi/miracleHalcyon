import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ArticleHeader } from "../../../src/components/article/ArticleHeader";

afterEach(cleanup);

// preview-match-reader：读者页与写文章页预览共用的标题区（components.md ArticleHeader）
describe("ArticleHeader", () => {
  const stats = { count: 3150, displayWords: 3200, minutes: 11 };

  it("标题、长日期 · 字数 · 阅读时长；有 updated 时显示更新于", () => {
    const { container } = render(<ArticleHeader title="标题" publishedAt="2026-10-10" updated="2026-11-02" stats={stats} tags={[]} />);
    expect({
      h1: screen.getByRole("heading", { level: 1 }).textContent,
      meta: container.querySelector("p")?.textContent?.replace(/\s+/g, " "),
      times: [...container.querySelectorAll("time")].map((t) => t.getAttribute("datetime")),
      tagList: screen.queryByRole("list", { name: "标签" }),
    }).toEqual({
      h1: "标题",
      meta: "2026年10月10日 星期六·约 3,200 字 · 阅读 11 分钟·更新于 2026年11月2日",
      times: ["2026-10-10", "2026-11-02"],
      tagList: null,
    });
  });

  it("没有 updated 时不显示更新于；标签有 href 为链接，没有 href 为不可点的标签块", () => {
    render(<ArticleHeader title="标题" publishedAt="2026-10-10" stats={stats} tags={[{ label: "astro", href: "/tags/astro" }, { label: "草稿" }]} />);
    expect({
      updated: screen.queryByText(/更新于/),
      links: screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]),
      items: screen.getAllByRole("listitem").map((li) => li.textContent),
    }).toEqual({ updated: null, links: [["astro", "/tags/astro"]], items: ["astro", "草稿"] });
  });
});
