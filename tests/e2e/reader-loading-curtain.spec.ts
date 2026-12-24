import { expect, test, type Page } from "@playwright/test";

// 加载幕布（reader-shell.md"加载幕布"，US-01 BH-11）。数据：reader-fixture
// 每个页面记录 html[data-curtain] 的取值序列，以及灯泡点亮动画是否完整播完
type Log = { states: string[]; glowDone: boolean; transition?: boolean };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const log: Log = { states: [], glowDone: false };
    (window as unknown as { curtain: Log }).curtain = log;
    const observe = () => {
      const state = document.documentElement.dataset.curtain ?? "none";
      if (log.states.at(-1) !== state) log.states.push(state);
    };
    new MutationObserver(observe).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-curtain"] });
    document.addEventListener("animationend", (event) => {
      if (event.animationName === "curtain-light") log.glowDone = true;
    });
    addEventListener("pagereveal", (event) => {
      log.transition = !!(event as Event & { viewTransition: unknown }).viewTransition;
    });
  });
});

const log = (page: Page) => page.evaluate(() => (window as unknown as { curtain: Log }).curtain);
const settled = async (page: Page) => {
  await expect.poll(async () => (await log(page)).states.at(-1)).toBe("none");
  return log(page);
};
const home = (page: Page) => page.getByRole("banner").getByRole("link", { name: "miracleHalcyon" });

test("[TC-US01-11] 首次访问灯泡完整点亮，之后不再完整播放", async ({ page }) => {
  await page.goto("/posts");
  await expect(page.locator("html")).toHaveAttribute("data-curtain", "first");
  const first = await settled(page);
  expect(first.states).toEqual(["first", "out", "none"]);
  expect(first.glowDone).toBe(true);

  await page.goto("about:blank");
  await page.goto("/posts");
  const again = await settled(page);
  expect(again.states).toEqual(["covered", "out", "none"]);
  expect(again.glowDone).toBe(false);
});

test("[TC-US01-11] 点链接盖上，新页面准备好就收走", async ({ page }) => {
  await page.goto("/posts");
  await settled(page);
  await home(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-curtain", "in");
  await expect(page).toHaveURL(/\/$/);
  const next = await settled(page);
  expect(next.states).toEqual(["covered", "out", "none"]);
  expect(next.glowDone).toBe(false);
  expect(next.transition ?? false).toBe(false);

  // 后退没有幕布，也不会停在盖住的状态
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/posts$/);
  await expect(page.locator("html")).not.toHaveAttribute("data-curtain");
  await expect(page.locator("[data-loading-curtain]")).toBeHidden();
});

test("[TC-US01-11] 新页面返回慢时灯泡点亮，新页面接着显示亮的灯泡", async ({ page }) => {
  await page.goto("/posts");
  await settled(page);
  await page.route(/\/$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue();
  });
  await home(page).click();
  await expect.poll(() => page.locator("[data-curtain-glow]").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await expect(page.locator("[data-curtain-bulb]")).toHaveCSS("opacity", "1");
  await expect(page).toHaveURL(/\/$/);
  expect((await settled(page)).states).toEqual(["lit", "out", "none"]);
});

test("[TC-US01-11] 书影音分类切换没有幕布", async ({ page }) => {
  await page.goto("/media");
  await settled(page);
  await page.evaluate(() => location.assign("/media/movie"));
  await expect(page).toHaveURL(/\/media\/movie$/);
  await page.waitForLoadState();
  expect((await log(page)).states).toEqual([]);
});

test("[TC-US01-11] 减弱动效时没有幕布", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/posts");
  await page.waitForLoadState();
  expect((await log(page)).states).toEqual([]);
  await home(page).click();
  await expect(page).toHaveURL(/\/$/);
  await page.waitForLoadState();
  expect((await log(page)).states).toEqual([]);
});

test("[TC-US01-11] 脚本加载失败时幕布自行收走", async ({ page }) => {
  // 模块脚本可能内联也可能外链：去掉页面里的 type=module 脚本，只留 head 内联脚本
  await page.route(/\/posts$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/<script type="module"[\s\S]*?<\/script>/g, "");
    await route.fulfill({ response, body });
  });
  await page.goto("/posts");
  const front = page.locator(".loading-curtain-front");
  await expect(front).toBeInViewport();
  await expect(front).not.toBeInViewport({ timeout: 8000 });
  await expect(page.locator(".loading-curtain-back")).not.toBeInViewport();
});
