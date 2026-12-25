import { expect, test, type Page } from "@playwright/test";

// 春季四种组合的插画版（season-scenes.md"插画版 · 春季"，US-11 BH-08）
const painted = (page: Page) => page.locator('[data-painted="spring"]');
const resident = (page: Page) => painted(page).locator("[data-painted-resident]");
const sky = (page: Page) => painted(page).locator("[data-painted-sky]:visible");
const set = (page: Page, weather: string, theme: string) =>
  page.addInitScript(
    ([w, t]) => {
      if (sessionStorage.getItem("season")) return;
      sessionStorage.setItem("season", "spring");
      sessionStorage.setItem("weather", w!);
      localStorage.setItem("theme", t!);
    },
    [weather, theme],
  );
const LOOKS = [
  { weather: "clear", theme: "light", name: "clear-day", mood: /perched/ },
  { weather: "clear", theme: "dark", name: "clear-night", mood: /peeking/ },
  { weather: "overcast", theme: "light", name: "rain-day", mood: /dozing/ },
  { weather: "overcast", theme: "dark", name: "rain-night", mood: /standing|walking/ },
];

test.use({ viewport: { width: 1440, height: 819 } });

// [TC-US11-09][SC-SCENE-08]
for (const { weather, theme, name, mood } of LOOKS)
  test(`[TC-US11-09] ${name}：显示自己的远景与居民，点空白处有花瓣落下`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await set(page, weather, theme);
    await page.goto("/");
    await expect(painted(page)).toHaveAttribute("data-live", "", { timeout: 15_000 });
    await expect(page.locator("[data-season-scene]")).toBeHidden();
    await expect(sky(page)).toHaveCount(1);
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(resident(page)).toHaveAttribute("data-mood", mood);
    await page.mouse.click(1100, 640);
    await expect(painted(page)).not.toHaveAttribute("data-falling", "0");
    expect(errors).toEqual([]);
  });

test("[TC-US11-09] 换天气、换昼夜只换画面不重来；换到夏季后收起，转一圈回来还在", async ({ page }) => {
  await set(page, "clear", "light");
  await page.goto("/");
  await expect(painted(page)).toHaveAttribute("data-live", "", { timeout: 15_000 });
  await painted(page).locator("canvas").evaluate((el) => el.setAttribute("data-same", ""));
  await page.getByRole("button", { name: /^季节、天气与昼夜：/ }).click();
  const pick = (group: string, label: string) => page.getByRole("radiogroup", { name: group }).getByText(label, { exact: true }).click();
  for (const [group, label, name, mood] of [
    ["天气", "阴", "rain-day", /dozing|watching/],
    ["昼夜", "夜", "rain-night", /standing|walking|hiding/],
    ["天气", "晴", "clear-night", /peeking|hiding/],
    ["昼夜", "昼", "clear-day", /perched/],
  ] as const) {
    await pick(group, label);
    await expect(sky(page)).toHaveCount(1);
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(resident(page)).toHaveAttribute("data-mood", mood);
  }
  await expect(painted(page).locator("canvas[data-same]")).toHaveCount(1);

  const next = page.getByRole("button", { name: /^下一季：/ });
  await next.click();
  await expect(painted(page)).toBeHidden();
  await expect(page.locator('[data-painted="summer"]')).toBeVisible();
  for (const season of ["autumn", "winter", "spring"]) {
    await next.click();
    await expect(page.locator("[data-season-scene]")).toHaveAttribute("data-scene", new RegExp(`^${season}-`));
  }
  await expect(painted(page)).toBeVisible();
});

test("[TC-US11-09] 减弱动效时四种组合都是静态图，点击无反应", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const { weather, theme, name } of LOOKS) {
    await page.evaluate(
      ([w, t]) => {
        sessionStorage.setItem("season", "spring");
        sessionStorage.setItem("weather", w!);
        localStorage.setItem("theme", t!);
      },
      [weather, theme],
    );
    await page.reload();
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(painted(page).locator("[data-painted-branch] > [data-painted-still]").first()).toBeVisible();
    await expect(painted(page).locator(`[data-painted-when="${name}"] [data-painted-still]`).first()).toBeVisible();
    await page.mouse.click(1100, 640);
    await expect(painted(page).locator("canvas")).toHaveCount(0);
  }
});

for (const [width, height] of [
  [390, 844],
  [360, 640],
])
  test(`[TC-US11-09] ${width}×${height}：枝条在简介下方，没有横向滚动，不下载电脑用的大图`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await set(page, "overcast", "dark");
    await page.goto("/");
    await expect(painted(page)).toHaveAttribute("data-live", "", { timeout: 15_000 });
    const box = await page.evaluate(() => {
      const of = (name: string) => document.querySelector(name)!.getBoundingClientRect();
      return { intro: of("main section p:last-child").bottom, branch: of('[data-painted="spring"] [data-painted-branch]').top, scroll: document.documentElement.scrollWidth };
    });
    expect(box.branch).toBeGreaterThan(box.intro - 24); // 枝条图上缘是空的
    expect(box.scroll).toBeLessThanOrEqual(width);
    const art = await page.evaluate(() => (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter(({ name, initiatorType }) => initiatorType !== "script" && initiatorType !== "other" && /season\/spring|blossom|right-back/.test(name) && /\.webp/.test(name)).map(({ name }) => name.split("/").pop()!));
    expect(art.some((name) => name.startsWith("blossom-small"))).toBe(true);
    expect(art.filter((name) => /^(blossom\.|left|right-|haze)/.test(name))).toEqual([]);
  });
