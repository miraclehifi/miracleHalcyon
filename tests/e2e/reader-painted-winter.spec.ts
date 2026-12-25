import { expect, test, type Page } from "@playwright/test";

// 冬季四种组合的插画版（season-scenes.md"插画版"，US-11 BH-10）
const painted = (page: Page) => page.locator('[data-painted="winter"]');
const resident = (page: Page) => painted(page).locator("[data-painted-resident]");
const sky = (page: Page) => painted(page).locator("[data-painted-sky]:visible");
const set = (page: Page, weather: string, theme: string) =>
  page.addInitScript(
    ([w, t]) => {
      if (sessionStorage.getItem("season")) return;
      sessionStorage.setItem("season", "winter");
      sessionStorage.setItem("weather", w!);
      localStorage.setItem("theme", t!);
    },
    [weather, theme],
  );
const LOOKS = [
  { weather: "clear", theme: "light", name: "clear-day", mood: "sitting", own: "sky-dusk", snow: "melt" },
  { weather: "clear", theme: "dark", name: "clear-night", mood: "sitting", own: "sky-stars", snow: "frost" },
  { weather: "overcast", theme: "light", name: "rain-day", mood: "listening", own: "sky-snow", snow: "snow" },
  { weather: "overcast", theme: "dark", name: "rain-night", mood: "gone", own: "sky-deep", snow: "heavy" },
];
const live = (page: Page) => expect(painted(page)).toHaveAttribute("data-live", "", { timeout: 15_000 });
const named = (urls: string[]) => urls.map((url) => url.match(/winter\/([\w-]+)/)?.[1] ?? url.match(/([\w-]+)\.[\w-]+\.webp/)?.[1]).filter((name) => name !== undefined);

test.use({ viewport: { width: 1440, height: 819 } });

// [TC-US11-11]
for (const { weather, theme, name, mood, own, snow } of LOOKS)
  test(`[TC-US11-11] ${name}：显示自己的远景与居民，只下载自己那套图，点空白处枝上的雪落下`, async ({ page }) => {
    const errors: string[] = [];
    const images: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => request.resourceType() === "image" && images.push(request.url()));
    await set(page, weather, theme);
    await page.goto("/");
    await live(page);
    await expect(page.locator("[data-season-scene]")).toBeHidden();
    await expect(sky(page)).toHaveCount(1);
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(resident(page)).toHaveAttribute("data-mood", mood);
    const loaded = named(images);
    expect(loaded.filter((file) => file.startsWith("sky-"))).toEqual([own]);
    expect(loaded.filter((file) => /^(melt|frost|snow|heavy)(-small)?$/.test(file))).toEqual([snow]);
    expect(loaded.filter((file) => file.startsWith("still-"))).toEqual([]);
    await page.mouse.click(1100, 640);
    if (snow === "frost") await expect(painted(page)).toHaveAttribute("data-falling", "0"); // 只有薄霜
    else await expect(painted(page)).not.toHaveAttribute("data-falling", "0");
    expect(errors).toEqual([]);
  });

test("[TC-US11-11] 雪兔点一下跳走，过一会儿回来", async ({ page }) => {
  await set(page, "clear", "light");
  await page.goto("/");
  await live(page);
  await page.mouse.click(1100, 640);
  await expect(resident(page)).toHaveAttribute("data-mood", "away");
  await expect(resident(page)).toHaveAttribute("data-mood", "sitting", { timeout: 15_000 });
});

test("[TC-US11-11] 耳朵缩进雪里再伸出；光靠近小影子就躲，走开后回来", async ({ page }) => {
  await set(page, "overcast", "light");
  await page.goto("/");
  await live(page);
  await page.mouse.click(1100, 640);
  await expect(resident(page)).toHaveAttribute("data-mood", "ducking");
  await expect(resident(page)).toHaveAttribute("data-mood", "listening", { timeout: 8000 });

  await page.evaluate(() => {
    sessionStorage.setItem("weather", "clear");
    localStorage.setItem("theme", "dark");
  });
  await page.reload();
  await live(page);
  await page.mouse.move(960, 690);
  await expect(resident(page)).toHaveAttribute("data-mood", "hiding");
  await page.mouse.move(700, 100);
  await expect(resident(page)).toHaveAttribute("data-mood", "sitting", { timeout: 8000 });
});

test("[TC-US11-11] 换天气、换昼夜各换一套枝条，画布不重建；换季后回来照常", async ({ page }) => {
  await set(page, "clear", "light");
  await page.goto("/");
  await live(page);
  await painted(page).locator("canvas").evaluate((el) => el.setAttribute("data-same", ""));
  await page.getByRole("button", { name: /^季节、天气与昼夜：/ }).click();
  const pick = (group: string, label: string) => page.getByRole("radiogroup", { name: group }).getByText(label, { exact: true }).click();
  for (const [group, label, name, mood] of [
    ["天气", "阴", "rain-day", "listening"],
    ["昼夜", "夜", "rain-night", "gone"],
    ["天气", "晴", "clear-night", /sitting|hiding/],
    ["昼夜", "昼", "clear-day", "sitting"],
  ] as const) {
    await pick(group, label);
    await expect(sky(page)).toHaveCount(1);
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(resident(page)).toHaveAttribute("data-mood", mood);
  }
  const next = page.getByRole("button", { name: /^下一季：/ });
  await next.click();
  await expect(painted(page)).toBeHidden();
  for (let i = 0; i < 3; i++) await next.click();
  await expect(sky(page)).toHaveAttribute("data-painted-sky", "clear-day");
  await expect(painted(page).locator("canvas[data-same]")).toHaveCount(1);
});

test("[TC-US11-11] 减弱动效时都是静态图，点击无反应", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const { weather, theme, name } of LOOKS) {
    await page.evaluate(
      ([w, t]) => {
        sessionStorage.setItem("season", "winter");
        sessionStorage.setItem("weather", w!);
        localStorage.setItem("theme", t!);
      },
      [weather, theme],
    );
    await page.reload();
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(painted(page).locator(`[data-painted-branch] [data-painted-when="${name}"] [data-painted-still]`)).toBeVisible();
    await expect(painted(page).locator("[data-painted-branch] [data-painted-still]:visible")).toHaveCount(1);
    await page.mouse.click(1100, 640);
    await expect(painted(page).locator("canvas")).toHaveCount(0);
  }
});

for (const [width, height] of [[390, 844], [360, 640]] as const)
  test(`[TC-US11-11] ${width}×${height}：枝条在简介下方，没有横向滚动，只下载小图`, async ({ page }) => {
    const images: string[] = [];
    page.on("request", (request) => request.resourceType() === "image" && images.push(request.url()));
    await page.setViewportSize({ width, height });
    await set(page, "overcast", "dark");
    await page.goto("/");
    await live(page);
    const box = await page.evaluate(() => {
      const of = (name: string) => document.querySelector(name)!.getBoundingClientRect();
      return { intro: of("main section p:last-child").bottom, branch: of('[data-painted="winter"] [data-painted-branch]').top, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(box.branch).toBeGreaterThan(box.intro - 24);
    expect(box.over).toBe(0);
    const loaded = named(images);
    expect(loaded.filter((file) => file.startsWith("sky-"))).toEqual(["sky-deep-tall"]);
    expect(loaded.filter((file) => /^(melt|frost|snow|heavy)(-small)?$/.test(file))).toEqual(["heavy-small"]);
  });
