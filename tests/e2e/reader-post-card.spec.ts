import { expect, test, type Page } from "@playwright/test";
import { waitForHydration } from "./support/hydration";

// 文章卡片细节（reader-post-list.md"文章卡片"，US-04）。数据：reader-fixture
const card = (page: Page, title: string) => page.getByRole("list", { name: "文章" }).getByRole("article").filter({ has: page.getByRole("heading", { name: title }) });
// Tailwind 4 的 translate-* 写在 CSS translate 属性上（不是 transform）
const look = (page: Page, title: string) =>
  card(page, title).evaluate((el) => {
    const { translate, backgroundColor } = getComputedStyle(el);
    return { still: ["none", "0px"].includes(translate), translate, tinted: !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(backgroundColor) };
  });
// 等水合与列表入场动画（pop，约 620ms + 逐行 50ms）结束后再量尺寸
async function settled(page: Page) {
  await waitForHydration(page);
  await page.waitForTimeout(1500);
}

// [TC-US04-03][TC-US04-04][SC-BROWSE-03] 无摘要文章取正文纯文本，最多 3 行
test("[TC-US04-04] 正文摘要最多 3 行且不露出原文", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/posts");
  const excerpt = card(page, "Prev Post").locator("[data-excerpt]");
  await expect(excerpt).toContainText("标题 粗体文字");
  expect(await excerpt.textContent()).not.toMatch(/[#*!]|\]\(/);
  const { h, lh } = await excerpt.evaluate((el) => ({ h: el.clientHeight, lh: parseFloat(getComputedStyle(el).lineHeight) }));
  expect(h).toBeLessThanOrEqual(lh * 3 + 1);
});

// [TC-US04-05][SC-BROWSE-04] 封面与无封面布局
test("[TC-US04-05] 封面显示与无封面布局", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts");
  await settled(page);
  const cover = card(page, "Hello Halcyon").locator("img");
  await expect(cover).toHaveCSS("object-fit", "cover");
  const box = (await cover.boundingBox())!;
  expect([Math.round(box.width), Math.round(box.height)]).toEqual([128, 128]);
  // 文字比封面矮时，封面下方只留内边距 22 + 边框 1
  const frame = (await card(page, "Hello Halcyon").boundingBox())!;
  expect(Math.round(frame.y + frame.height - box.y - box.height)).toBe(23);
  await expect(card(page, "Prev Post").locator("img")).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const phone = (await cover.boundingBox())!;
  expect([Math.round(phone.width), Math.round(phone.height)]).toEqual([72, 72]);
});

// [TC-US04-09][SC-BROWSE-09] 悬停上移 3px 且底色变化；减弱动效只变底色，触屏都不变
test("[TC-US04-09] 卡片悬停效果", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts");
  await settled(page);
  expect(await look(page, "Hello Halcyon")).toMatchObject({ still: true, tinted: false });
  await card(page, "Hello Halcyon").hover();
  await expect.poll(() => look(page, "Hello Halcyon")).toMatchObject({ translate: "0px -3px", tinted: true });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(0, 0);
  await card(page, "Latest Post").hover();
  await expect.poll(() => look(page, "Latest Post")).toMatchObject({ still: true, tinted: true });
});

test("[TC-US04-09] 触屏点按没有悬停效果", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/posts");
  await settled(page);
  // 触屏没有悬停：即使列表因兼容事件选中了该行，(hover: hover) 之外也没有变化
  await card(page, "Hello Halcyon").locator("time").dispatchEvent("mouseover");
  await page.waitForTimeout(400);
  expect(await look(page, "Hello Halcyon")).toMatchObject({ still: true, tinted: false });
  await context.close();
});

// [TC-US04-15][SC-BROWSE-02] 直角细线框，四角十字标记压在边框角上
test("[TC-US04-15] 卡片细线框与四角标记", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/posts");
  await settled(page);
  const hello = card(page, "Hello Halcyon");
  await expect(hello).toHaveCSS("border-top-style", "solid");
  await expect(hello).toHaveCSS("border-top-width", "1px");
  await expect(hello).toHaveCSS("border-top-left-radius", "0px");

  const offCenter = () =>
    hello.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const spots = [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]];
      return [...el.querySelectorAll("[data-corner]")].map((corner, i) => {
        const c = corner.getBoundingClientRect();
        return Math.max(Math.abs(c.left + c.width / 2 - spots[i][0]), Math.abs(c.top + c.height / 2 - spots[i][1]));
      });
    });
  const gaps = await offCenter();
  expect(gaps).toHaveLength(4);
  expect(Math.max(...gaps)).toBeLessThanOrEqual(1);

  const title = (await hello.getByRole("heading").boundingBox())!;
  const date = (await hello.locator("time").boundingBox())!;
  expect(date.x).toBeGreaterThan(title.x + title.width);
  expect(date.y).toBeLessThan(title.y + title.height);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(Math.max(...(await offCenter()))).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
