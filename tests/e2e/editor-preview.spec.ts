import { expect, test } from "@playwright/test";
import { adminApi, login } from "./support/admin";
import { waitForHydration } from "./support/hydration";

const GFM = `# 标题
- [ ] 任务

| a | b |
|---|---|
| 1 | 2 |

> 引用

[Astro](https://astro.build)

\`\`\`ts
const answer: number = 42;
\`\`\`
`;

// [TC-US04-09][SC-PREVIEW-01][SC-PREVIEW-02] 输入 GFM 停止后 300ms 内预览显示渲染结果，代码块有高亮；预览区不含 script
// @timing：在 *-timing 项目中单独运行（playwright.config.ts）
test("[TC-US04-09] 输入 GFM 后预览 300ms 内更新且代码块高亮", { tag: "@timing" }, async ({ page, baseURL }, testInfo) => {
  const run = `${Date.now().toString(36)}${testInfo.project.name[0]}`;
  await login(page);
  const id = await adminApi(page, baseURL!).create({ title: `预览 ${run}` });
  await page.goto(`/admin/posts/${id}`);
  await waitForHydration(page);

  const body = page.getByRole("textbox", { name: "正文" });
  const preview = page.getByTestId("md-preview");
  // 预热：首次渲染含 Worker 冷启动，不计入 300ms
  await body.fill("```ts\nlet warm = 1;\n```");
  await expect(preview.locator(".expressive-code")).toHaveCount(1);

  await body.fill(GFM);
  await expect(preview.getByRole("heading", { level: 2, name: "标题", exact: true })).toBeVisible({ timeout: 300 }); // 正文 h1 与读者页一样降为 h2
  await expect(preview.getByRole("checkbox")).toHaveCount(1);
  await expect(preview.getByRole("table")).toBeVisible();
  await expect(preview.locator("blockquote")).toHaveText("引用");
  await expect(preview.getByRole("link", { name: "Astro" })).toHaveAttribute("href", "https://astro.build");
  await expect(preview.locator(".expressive-code pre span[style]").first()).toBeVisible(); // Shiki 着色
  await expect(preview.locator("script, style")).toHaveCount(0);
});

// [TC-US04-27] 预览与读者文章详情同一张纸（preview-match-reader）：标题区（唯一 h1、日期 · 字数、标签）、
// 正文 h1 降为 h2、首字下沉与段首缩进、预览模式下正文宽度与读者页相同（748）
test("[TC-US04-27] 预览与读者文章页排版一致", async ({ page, baseURL }, testInfo) => {
  const run = `${Date.now().toString(36)}${testInfo.project.name[0]}`;
  await login(page);
  const id = await adminApi(page, baseURL!).create({
    title: `纸张 ${run}`,
    tags: ["astro", "排版"],
    publishedAt: "2026-10-10",
    body: "第一段文字。\n\n# 小节\n\n第二段文字。",
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/admin/posts/${id}`);
  await waitForHydration(page);
  await page.getByRole("radiogroup", { name: "视图" }).getByRole("radio", { name: "预览" }).click();

  const preview = page.getByTestId("md-preview");
  const content = preview.locator(".article-content");
  await expect(content.getByRole("heading", { level: 2, name: "小节" })).toBeVisible();
  await expect(preview.getByRole("heading", { level: 1 })).toHaveText(`纸张 ${run}`);
  await expect(preview.locator("header")).toContainText("2026年10月10日 星期六");
  await expect(preview.locator("header")).toContainText(/约 \d+ 字 · 阅读 1 分钟/);
  await expect(preview.getByRole("list", { name: "标签" }).getByRole("listitem")).toHaveText(["astro", "排版"]);
  await expect(preview.getByRole("list", { name: "标签" }).getByRole("link")).toHaveCount(0); // 预览中标签不可点

  const paragraphs = content.locator(":scope > p");
  await expect(paragraphs.first()).toHaveAttribute("data-dropcap", "");
  expect(await paragraphs.nth(1).evaluate((el) => parseFloat(getComputedStyle(el).textIndent))).toBeGreaterThan(0);
  expect(Math.round((await content.boundingBox())!.width)).toBe(748); // 840 − 两侧边框 1 − 两侧内边距 45，与读者页相同
});
