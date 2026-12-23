import { expect, test, type Page } from "@playwright/test";

// 文章列表页两侧灯泡（reader-post-list.md"两侧灯泡"，US-04 BH-11–14）。数据：reader-fixture
const side = (page: Page, name: "left" | "right") => page.locator(`[data-bulb-side="${name}"] [data-bulb]`);
const all = (page: Page) => page.locator("[data-bulb]");
const scrollTo = (page: Page, ratio: number) =>
  page.evaluate((r) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * r), ratio);
const transforms = (page: Page) => all(page).evaluateAll((els) => els.map((el) => (el as SVGElement).style.transform));

async function waitSettled(page: Page) {
  await expect(page.locator("[data-falling-bulbs]")).toHaveAttribute("data-settled", "", { timeout: 25_000 });
}

test.use({ viewport: { width: 1920, height: 1080 } });

// [TC-US04-11][SC-BROWSE-11]
test("[TC-US04-11] 滚动时两侧灯泡落下并堆住，往回滚不收回", async ({ page }) => {
  test.slow();
  await page.goto("/posts");
  await expect(all(page)).toHaveCount(0);

  await scrollTo(page, 0.4);
  await expect.poll(() => side(page, "left").count()).toBeGreaterThan(0);
  await expect.poll(() => side(page, "right").count()).toBeGreaterThan(0);
  expect(await side(page, "left").count()).toBeLessThan(20);

  await scrollTo(page, 1);
  await expect(side(page, "left")).toHaveCount(20, { timeout: 15_000 });
  await expect(side(page, "right")).toHaveCount(20, { timeout: 15_000 });
  await waitSettled(page);

  // 图形中心在正文列之外、视口之内，且高于页脚上边线
  const { centers, footerTop, overflowX } = await page.evaluate(() => ({
    centers: [...document.querySelectorAll("[data-bulb]")].map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }),
    footerTop: document.querySelector("footer")!.getBoundingClientRect().top,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  const contentLeft = (width - 896) / 2;
  for (const { x, y } of centers) {
    expect(x > 0 && x < width && (x < contentLeft || x > contentLeft + 896)).toBe(true);
    expect(y).toBeLessThan(footerTop - 15);
    expect(y).toBeGreaterThan(footerTop - 320);
  }
  expect(overflowX).toBe(0);

  await scrollTo(page, 0);
  await expect(all(page)).toHaveCount(40);
});

// [TC-US04-11] 不足一屏的页面不能滚动，打开就落下
test("[TC-US04-11] 页面不足一屏时灯泡直接落下", async ({ page }) => {
  await page.goto("/posts/page/3");
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await expect.poll(() => all(page).count()).toBeGreaterThan(4);
});

// [TC-US04-12][SC-BROWSE-12]
test("[TC-US04-12] 窄视口与标签页没有灯泡，也不加载物理引擎", async ({ page }) => {
  const physics: string[] = [];
  page.on("request", (request) => {
    if (/bulb-physics/.test(request.url())) physics.push(request.url());
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/posts");
  await scrollTo(page, 1);
  await page.waitForTimeout(500);
  await expect(all(page)).toHaveCount(0);
  expect(physics).toEqual([]);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await scrollTo(page, 1);
  await expect.poll(() => all(page).count()).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(all(page)).toHaveCount(0);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/tags/astro");
  await scrollTo(page, 1);
  await page.waitForTimeout(500);
  await expect(all(page)).toHaveCount(0);
});

test.describe("减弱动效", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  // [TC-US04-13][SC-BROWSE-13]
  test("[TC-US04-13] 直接显示堆好的灯泡，位置不再变化", async ({ page }) => {
    await page.goto("/posts");
    await expect(all(page)).toHaveCount(40);
    const before = await transforms(page);
    await page.waitForTimeout(500);
    expect(await transforms(page)).toEqual(before);
  });

  // [TC-US04-14][SC-BROWSE-14]
  test("[TC-US04-14] 点击灯泡碎裂", async ({ page }) => {
    await page.goto("/posts");
    await expect(all(page)).toHaveCount(40);
    const layer = page.locator("[data-falling-bulbs]");
    await expect(layer).toHaveAttribute("aria-hidden", "true");
    await expect(layer.locator("a, button, [tabindex]")).toHaveCount(0);

    // 取一个中心点没有被别的灯泡盖住的灯泡
    const point = await all(page).evaluateAll((els) => {
      for (const el of els) {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (document.elementFromPoint(x, y)?.closest("[data-bulb]") === el) return { x, y };
      }
      return null;
    });
    expect(point).not.toBeNull();
    await page.mouse.click(point!.x, point!.y);
    const broken = page.locator("[data-bulb][data-broken]");
    await expect(broken).toHaveCount(1);
    await expect(broken.locator("use")).toHaveAttribute("href", "#bulb-broken");
    await page.mouse.click(point!.x, point!.y);
    await expect(broken).toHaveCount(1);
  });
});
