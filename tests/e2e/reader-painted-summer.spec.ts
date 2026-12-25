import { expect, test, type Page } from "@playwright/test";

// 夏季其余三种组合的插画版（season-scenes.md"插画版"，US-11 BH-07）；05 树荫见 reader-painted-shade.spec.ts
const painted = (page: Page) => page.locator('[data-painted="summer"]');
const resident = (page: Page) => painted(page).locator("[data-painted-resident]");
const sky = (page: Page) => painted(page).locator("[data-painted-sky]:visible");
const set = (page: Page, weather: string, theme: string) =>
  page.addInitScript(
    ([w, t]) => {
      if (sessionStorage.getItem("season")) return;
      sessionStorage.setItem("season", "summer");
      sessionStorage.setItem("weather", w!);
      localStorage.setItem("theme", t!);
    },
    [weather, theme],
  );
const LOOKS = [
  { weather: "clear", theme: "dark", name: "clear-night", mood: "following", own: "sky-firefly" },
  { weather: "overcast", theme: "light", name: "rain-day", mood: /swaying|flicking/, own: "sky-storm" },
  { weather: "overcast", theme: "dark", name: "rain-night", mood: "sitting", own: "sky-thunder" },
];
const live = (page: Page) => expect(painted(page)).toHaveAttribute("data-live", "", { timeout: 15_000 });

test.use({ viewport: { width: 1440, height: 819 } });

// [TC-US11-10]
for (const { weather, theme, name, mood, own } of LOOKS)
  test(`[TC-US11-10] ${name}：显示自己的远景与居民，只下载自己的远景，点空白处有叶子落下`, async ({ page }) => {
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
    expect(images.map((url) => url.match(/sky(-\w+)*/)?.[0]).filter(Boolean)).toEqual([own]);
    await page.mouse.click(1100, 640);
    await expect(painted(page)).not.toHaveAttribute("data-falling", "0");
    expect(errors).toEqual([]);
  });

test("[TC-US11-10] 点一下猫尾巴甩起来；光靠近小影子就躲，走开后回来", async ({ page }) => {
  await set(page, "overcast", "light");
  await page.goto("/");
  await live(page);
  await page.mouse.click(1200, 640);
  await expect(resident(page)).toHaveAttribute("data-mood", "flicking");

  await page.evaluate(() => {
    sessionStorage.setItem("weather", "clear");
    localStorage.setItem("theme", "dark");
  });
  await page.reload();
  await live(page);
  await page.mouse.move(1340, 230);
  await expect(resident(page)).toHaveAttribute("data-mood", "hiding");
  await page.mouse.move(700, 700);
  await expect(resident(page)).toHaveAttribute("data-mood", "following", { timeout: 8000 });
});

test("[TC-US11-10] 换天气、换昼夜只换画面不重来", async ({ page }) => {
  await set(page, "clear", "light");
  await page.goto("/");
  await live(page);
  await painted(page).locator("canvas").evaluate((el) => el.setAttribute("data-same", ""));
  await page.getByRole("button", { name: /^季节、天气与昼夜：/ }).click();
  const pick = (group: string, label: string) => page.getByRole("radiogroup", { name: group }).getByText(label, { exact: true }).click();
  for (const [group, label, name, mood] of [
    ["天气", "阴", "rain-day", /swaying|flicking/],
    ["昼夜", "夜", "rain-night", /sitting|hiding/],
    ["天气", "晴", "clear-night", /following|hiding/],
    ["昼夜", "昼", "clear-day", /asleep|awake/],
  ] as const) {
    await pick(group, label);
    await expect(sky(page)).toHaveCount(1);
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(resident(page)).toHaveAttribute("data-mood", mood);
  }
  await expect(painted(page).locator("canvas[data-same]")).toHaveCount(1);
});

test("[TC-US11-10] 减弱动效时都是静态图，点击无反应", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const { weather, theme, name } of LOOKS) {
    await page.evaluate(
      ([w, t]) => {
        sessionStorage.setItem("season", "summer");
        sessionStorage.setItem("weather", w!);
        localStorage.setItem("theme", t!);
      },
      [weather, theme],
    );
    await page.reload();
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(painted(page).locator(`[data-painted-when="${name}"] [data-painted-still="weather"]`)).toBeVisible();
    await page.mouse.click(1100, 640);
    await expect(painted(page).locator("canvas")).toHaveCount(0);
  }
});

for (const [width, height] of [[390, 844], [360, 640]] as const)
  test(`[TC-US11-10] ${width}×${height}：枝条在简介下方，没有横向滚动`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await set(page, "overcast", "light");
    await page.goto("/");
    await live(page);
    const box = await page.evaluate(() => {
      const of = (name: string) => document.querySelector(name)!.getBoundingClientRect();
      return { intro: of("main section p:last-child").bottom, branch: of('[data-painted="summer"] [data-painted-branch]').top, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(box.branch).toBeGreaterThan(box.intro - 24);
    expect(box.over).toBe(0);
  });
