import { expect, test, type Page } from "@playwright/test";

// 文章详情页两侧树枝（reader-post-detail.md"两侧树枝"，US-08 BH-10–14）。数据：reader-fixture 的 hello
// 总开关"显示季节与天气"关闭时为原来的淡绿叶；四季枝叶见 reader-season-branches.spec.ts
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("ambience", "off")));

const layer = (page: Page) => page.locator("[data-growing-branches]");
const leaves = (page: Page) => page.locator("[data-leaf]");
const grown = (page: Page) => page.locator("[data-leaf][data-out]");
const stems = (page: Page) => page.locator("[data-branch]").evaluateAll((els) => els.map((el) => el.getAttribute("d")));
// 只等树枝层：正文图片加载中的动画会一直转
const stillness = (page: Page) =>
  expect
    .poll(
      () =>
        layer(page).evaluate(
          (el) => el.getAnimations({ subtree: true }).filter(({ playState }) => playState === "running").length + Number(el.hasAttribute("data-swaying")),
        ),
      { timeout: 15_000 },
    )
    .toBe(0);
const scrollTo = (page: Page, ratio: number) =>
  page.evaluate((r) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * r), ratio);

// [TC-US08-10][SC-SIDEBAR-10]
test("[TC-US08-10] 树枝生长，叶子随阅读进度长出且不压文字", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/hello");
  await expect(layer(page)).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator('[data-leaf]:not([data-kind="leaf"])')).toHaveCount(0);
  await expect(page.locator('[data-branch-side="left"] [data-branch]').first()).toBeAttached({ timeout: 15_000 });
  await expect(page.locator('[data-branch-side="right"] [data-branch]').first()).toBeAttached();
  const total = await leaves(page).count();
  const start = await grown(page).count();
  expect(start).toBeGreaterThan(0);
  expect(start).toBeLessThan(total / 2);
  const shape = await stems(page);

  await scrollTo(page, 1);
  await expect(grown(page)).toHaveCount(total);
  await scrollTo(page, 0);
  await expect(page.getByRole("progressbar", { name: "阅读进度" }).filter({ visible: true })).toHaveAttribute("aria-valuenow", "0");
  await expect(grown(page)).toHaveCount(total);

  // 全部展开后再量：叶子不碰侧栏文字与纸张
  await stillness(page);
  const overlaps = await page.evaluate(() => {
    const texts = [...document.querySelectorAll<HTMLElement>("[data-side-text] :is(a, p, span)")].map((el) => el.getBoundingClientRect());
    const avoid = [...texts, document.querySelector("article")!.getBoundingClientRect()].filter(({ width }) => width > 0);
    return [...document.querySelectorAll("[data-leaf]")].filter((leaf) => {
      const a = leaf.getBoundingClientRect();
      return avoid.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
    }).length;
  });
  expect(overlaps).toBe(0);

  await page.reload();
  await expect(leaves(page)).toHaveCount(total, { timeout: 15_000 });
  expect(await stems(page)).toEqual(shape);
});

// [TC-US08-11][SC-SIDEBAR-11]
test("[TC-US08-11] 鼠标经过时附近的叶子长出，不挡点击", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/hello");
  await expect(leaves(page).first()).toBeAttached({ timeout: 15_000 });
  await stillness(page);
  // 选一片还没长出、在视口内的叶子
  const target = await page.evaluate(() => {
    const all = [...document.querySelectorAll<SVGGElement>("[data-leaf]")];
    for (const [index, leaf] of all.entries()) {
      const matrix = leaf.getScreenCTM()!;
      if (!leaf.hasAttribute("data-out") && matrix.e > 20 && matrix.e < 1900 && matrix.f > 100 && matrix.f < 1000)
        return { index, x: matrix.e, y: matrix.f };
    }
    return null;
  });
  expect(target).not.toBeNull();
  await page.mouse.move(target!.x + 5, target!.y + 5, { steps: 3 });
  await expect(leaves(page).nth(target!.index)).toHaveAttribute("data-out", "");
  expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest("[data-growing-branches]"), target!)).toBe(false);
});

// [TC-US08-12][SC-SIDEBAR-12]
test("[TC-US08-12] 减弱动效直接长满；窄屏没有树枝", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/hello");
  await expect(leaves(page).first()).toBeAttached({ timeout: 15_000 });
  expect(await grown(page).count()).toBe(await leaves(page).count());
  expect(await page.evaluate(() => document.querySelector("[data-growing-branches]")!.getAnimations({ subtree: true }).length)).toBe(0);
  expect((await leaves(page).first().boundingBox())!.width).toBeGreaterThan(2);

  await page.setViewportSize({ width: 1279, height: 900 });
  await page.goto("/posts/hello");
  await expect(page.locator("article").first()).toBeVisible();
  await expect(layer(page)).toBeHidden();
  await expect(leaves(page)).toHaveCount(0);
});

// [TC-US08-13][SC-SIDEBAR-13]
test("[TC-US08-13] 点击两侧空白处落叶，落完重新长出", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/hello");
  await expect(leaves(page).first()).toBeAttached({ timeout: 15_000 });
  await stillness(page);
  const falling = page.locator("[data-falling]");
  const attached = page.locator("[data-leaf][data-out]:not([data-falling] *)");

  await page.locator("#article-content p").first().click();
  await expect(falling).toHaveCount(0);

  // 鼠标先移过去：附近没长出的叶子会先长出来，长完再数
  await page.mouse.move(1780, 700);
  await page.waitForTimeout(300);
  await stillness(page);
  const before = await attached.count();
  await page.mouse.click(1780, 700);
  const dropped = await falling.count();
  expect(dropped).toBeGreaterThanOrEqual(6);
  expect(dropped).toBeLessThanOrEqual(14);
  expect(await attached.count()).toBe(before - dropped);
  const heights = () => falling.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  const from = await heights();
  await page.waitForTimeout(1200);
  const to = await heights();
  expect(to.length).toBe(from.length);
  expect(to.filter((top, i) => top > from[i] + 40).length).toBeGreaterThanOrEqual(6);

  await expect(falling).toHaveCount(0, { timeout: 10_000 });
  await expect(attached).toHaveCount(before, { timeout: 10_000 });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.click(1780, 700);
  await expect(falling).toHaveCount(0);
});

// [TC-US08-14][SC-SIDEBAR-14]
test("[TC-US08-14] 滚动时树枝弯曲，停下后回到原形状", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/posts/hello");
  await expect(leaves(page).first()).toBeAttached({ timeout: 15_000 });
  await stillness(page);
  const shape = await stems(page);
  const ends = (d: string) => {
    const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    return { root: numbers.slice(0, 2), tip: numbers.slice(-2) };
  };

  // 逐帧记录：滚动由页面自己发起，避免测试与页面往返的延迟
  const frames = await page.evaluate(async () => {
    const seen: string[][] = [];
    const start = performance.now();
    for (let passed = 0; passed < 1200; passed = performance.now() - start) {
      window.scrollTo(0, Math.min(400, passed) * 1.5); // 1500px/s，与帧率无关
      await new Promise(requestAnimationFrame);
      seen.push([...document.querySelectorAll("[data-branch]")].map((el) => el.getAttribute("d")!));
    }
    return seen;
  });
  const main = frames.map((ds) => ends(ds[0]));
  const rest = ends(shape[0]!);
  expect(Math.max(...main.map(({ tip }) => Math.hypot(tip[0] - rest.tip[0], tip[1] - rest.tip[1])))).toBeGreaterThan(5);
  for (const { root } of main) expect(root).toEqual(rest.root);

  await stillness(page);
  expect(await stems(page)).toEqual(shape);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await scrollTo(page, 0);
  await page.waitForTimeout(200);
  await expect(layer(page)).not.toHaveAttribute("data-swaying");
  expect(await stems(page)).toEqual(shape);
});
