import { expect, test, type Page } from "@playwright/test";

// 四季插画版共用的部分（season-scenes.md"插画版"，US-11）：下载量、横屏手机的雨、断网重试、矮窗口与打印
const set = (page: Page, season: string, weather: string, theme: string) =>
  page.addInitScript(
    ([s, w, t]) => {
      sessionStorage.setItem("season", s!);
      sessionStorage.setItem("weather", w!);
      localStorage.setItem("theme", t!);
    },
    [season, weather, theme],
  );
const painted = (page: Page, season: string) => page.locator(`[data-painted="${season}"]`);
const live = (page: Page, season: string) => expect(painted(page, season)).toHaveAttribute("data-live", "", { timeout: 15_000 });
const webps = (urls: string[]) => urls.map((url) => url.match(/([\w-]+)(?:\.[\w-]+)?\.webp/)?.[1]).filter((name) => name !== undefined);

// [TC-US11-13][SC-SCENE-12]
test("[TC-US11-13] 样式表晚到时也只下载当前这一种画面的图", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 819 });
  const images: string[] = [];
  page.on("request", (request) => request.resourceType() === "image" && images.push(request.url()));
  await page.route("**/*.css", async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    await route.continue();
  });
  await set(page, "winter", "overcast", "dark");
  await page.goto("/");
  await live(page, "winter");
  const loaded = webps(images);
  expect(loaded.filter((name) => name.startsWith("still-"))).toEqual([]);
  expect(loaded.length).toBeLessThan(12);
  expect(await page.locator('[data-painted] [style*="background-image"]').count()).toBe(0);
});

// [TC-US11-13]
for (const season of ["spring", "autumn"])
  test(`[TC-US11-13] 横屏手机上 ${season} 的雨：枝条在屏幕外也在下`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await set(page, season, "overcast", "light");
    await page.goto("/");
    await live(page, season);
    const shot = () => page.screenshot({ clip: { x: 0, y: 80, width: 844, height: 300 } });
    await expect.poll(async () => (await shot()).equals(await shot()), { timeout: 10_000 }).toBe(false);
  });

// [TC-US11-13]
test("[TC-US11-13] 换天气时断网，网络恢复后再换会重新下载枝叶", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 819 });
  await set(page, "winter", "clear", "light");
  let asked = 0;
  let down = true;
  await page.route(/\/snow\.[^/]*webp/, (route) => {
    asked += 1;
    return down ? route.abort() : route.continue();
  });
  await page.goto("/");
  await live(page, "winter");
  const change = (value: string) => page.locator(`input[name="ambience-weather"][value="${value}"]`).evaluate((input: HTMLInputElement) => input.click());
  await change("overcast");
  await expect.poll(() => asked).toBeGreaterThan(0);
  down = false;
  const before = asked;
  await change("clear");
  await change("overcast");
  await expect.poll(() => asked).toBeGreaterThan(before);
});

// [TC-US11-13]
test("[TC-US11-13] 矮窗口在简介下垫底色；打印时没有画面", async ({ page }) => {
  await set(page, "winter", "clear", "light");
  const veil = () => page.locator("main section[data-scene-avoid]").evaluate((el) => getComputedStyle(el, "::before").content !== "none" && getComputedStyle(el, "::before").display === "block");
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto("/");
  await expect(painted(page, "winter")).toBeVisible();
  expect(await veil()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 819 });
  expect(await veil()).toBe(false);
  await page.emulateMedia({ media: "print" });
  await expect(painted(page, "winter")).toBeHidden();
});
