import { expect, test, type Page } from "@playwright/test";

// 秋季四种组合的插画版（season-scenes.md"插画版"，US-11 BH-11）
const painted = (page: Page) => page.locator('[data-painted="autumn"]');
const resident = (page: Page) => painted(page).locator("[data-painted-resident]");
const sky = (page: Page) => painted(page).locator("[data-painted-sky]:visible");
const set = (page: Page, weather: string, theme: string) =>
  page.addInitScript(
    ([w, t]) => {
      if (sessionStorage.getItem("season")) return;
      sessionStorage.setItem("season", "autumn");
      sessionStorage.setItem("weather", w!);
      localStorage.setItem("theme", t!);
    },
    [weather, theme],
  );
const LOOKS = [
  { weather: "clear", theme: "light", name: "clear-day", own: "sky-sun", art: ["maple-branch", "maple-left", "maple-right", "squirrel-sun"], after: "away" },
  { weather: "clear", theme: "dark", name: "clear-night", own: "sky-moon", art: ["maple-branch", "maple-left", "maple-right"], after: /sitting|hiding/ },
  { weather: "overcast", theme: "light", name: "rain-day", own: "sky-lake", art: ["afloat", "dock", "reeds-branch", "reeds-left", "reeds-right", "squirrel-rain"], after: "startled" },
  { weather: "overcast", theme: "dark", name: "rain-night", own: "sky-night-lake", art: ["afloat", "boat", "maple-branch", "maple-left", "maple-right"], after: /sitting|hiding/ },
];
const live = (page: Page) => expect(painted(page)).toHaveAttribute("data-live", "", { timeout: 15_000 });
// 构建产物的文件名是"原名.散列.webp"
const named = (urls: string[]) => urls.map((url) => url.match(/([\w-]+)(?:\.[\w-]+)?\.webp/)?.[1]).filter((name) => name !== undefined);

test.use({ viewport: { width: 1440, height: 819 } });

// [TC-US11-12]
for (const { weather, theme, name, own, art, after } of LOOKS)
  test(`[TC-US11-12] ${name}：显示自己的远景与居民，只下载自己那套图，点空白处有反应`, async ({ page }) => {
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
    await expect(resident(page)).toHaveAttribute("data-mood", "sitting");
    const loaded = named(images);
    expect(loaded.filter((file) => file.startsWith("sky-"))).toEqual([own]);
    expect([...new Set(loaded.filter((file) => /^(maple|reeds|squirrel|boat|dock|afloat)/.test(file)))].sort()).toEqual(art);
    expect(loaded.filter((file) => file.startsWith("still-"))).toEqual([]);
    await page.mouse.click(1100, 640);
    await expect(resident(page)).toHaveAttribute("data-mood", after);
    if (name === "rain-day") await expect(painted(page)).toHaveAttribute("data-falling", "0"); // 芦苇不掉东西
    else await expect(painted(page)).not.toHaveAttribute("data-falling", "0");
    expect(errors).toEqual([]);
  });

test("[TC-US11-12] 松鼠点一下跑走，过一会儿回来", async ({ page }) => {
  await set(page, "clear", "light");
  await page.goto("/");
  await live(page);
  await page.mouse.click(1100, 640);
  await expect(resident(page)).toHaveAttribute("data-mood", "away");
  await expect(resident(page)).toHaveAttribute("data-mood", "sitting", { timeout: 15_000 });
});

test("[TC-US11-12] 光靠近小船，小影子压低叶子；光走开后抬起", async ({ page }) => {
  await set(page, "overcast", "dark");
  await page.goto("/");
  await live(page);
  await page.mouse.move(950, 665);
  await expect(resident(page)).toHaveAttribute("data-mood", "hiding");
  await page.mouse.move(500, 100);
  await expect(resident(page)).toHaveAttribute("data-mood", "sitting", { timeout: 8000 });
});

test("[TC-US11-12] 换天气、换昼夜各换画面，画布不重建；换季后回来照常", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await set(page, "clear", "light");
  await page.goto("/");
  await live(page);
  await painted(page).locator("canvas").evaluate((el) => el.setAttribute("data-same", ""));
  await page.getByRole("button", { name: /^季节、天气与昼夜：/ }).click();
  const pick = (group: string, label: string) => page.getByRole("radiogroup", { name: group }).getByText(label, { exact: true }).click();
  for (const [group, label, name] of [
    ["天气", "阴", "rain-day"],
    ["昼夜", "夜", "rain-night"],
    ["天气", "晴", "clear-night"],
    ["昼夜", "昼", "clear-day"],
  ] as const) {
    await pick(group, label);
    await expect(sky(page)).toHaveCount(1);
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(resident(page)).toHaveAttribute("data-mood", /sitting|hiding/);
  }
  const next = page.getByRole("button", { name: /^下一季：/ });
  await next.click();
  await expect(painted(page)).toBeHidden();
  for (let i = 0; i < 3; i++) await next.click();
  await expect(sky(page)).toHaveAttribute("data-painted-sky", "clear-day");
  await expect(painted(page).locator("canvas[data-same]")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("[TC-US11-12] 减弱动效时都是静态图，点击无反应", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const { weather, theme, name } of LOOKS) {
    await page.evaluate(
      ([w, t]) => {
        sessionStorage.setItem("season", "autumn");
        sessionStorage.setItem("weather", w!);
        localStorage.setItem("theme", t!);
      },
      [weather, theme],
    );
    await page.reload();
    await expect(sky(page)).toHaveAttribute("data-painted-sky", name);
    await expect(painted(page).locator(`[data-painted-left] [data-painted-when="${name}"] [data-painted-still]`)).toBeVisible();
    await expect(painted(page).locator("[data-painted-left] [data-painted-still]:visible")).toHaveCount(1);
    await expect(painted(page).locator('[data-painted-still="boat"]')).toBeVisible({ visible: name === "rain-night" });
    await page.mouse.click(1100, 640);
    await expect(painted(page).locator("canvas")).toHaveCount(0);
  }
});

for (const [width, height] of [[390, 844], [360, 640]] as const)
  for (const { weather, theme, name, own } of LOOKS)
    test(`[TC-US11-12] ${width}×${height} ${name}：画面在简介下方，没有横向滚动，只下载小图`, async ({ page }) => {
      const images: string[] = [];
      page.on("request", (request) => request.resourceType() === "image" && images.push(request.url()));
      await page.setViewportSize({ width, height });
      await set(page, weather, theme);
      await page.goto("/");
      await live(page);
      const box = await page.evaluate(() => {
        const of = (name: string) => document.querySelector(name)!.getBoundingClientRect();
        const { bottom } = of('[data-painted="autumn"]');
        return { intro: of("main section p:last-child").bottom, branch: of('[data-painted="autumn"] [data-painted-branch]').top, bottom, sky: [...document.querySelectorAll('[data-painted="autumn"] [data-painted-sky]')].map((el) => el.getBoundingClientRect().bottom).filter(Boolean), over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      expect(box.branch).toBeGreaterThan(box.intro - 24);
      expect(box.over).toBe(0);
      expect(box.sky).toEqual([box.bottom]); // 远景贴着页面底部，月亮和湖岸不会滑到文字背后
      const loaded = named(images);
      // 不到 4KB 的远景在构建时内嵌进页面，没有单独的下载
      const inlined = await painted(page).locator(`[data-painted-sky="${name}"]`).evaluate((el) => getComputedStyle(el).backgroundImage.startsWith('url("data:'));
      expect(loaded.filter((file) => file.startsWith("sky-"))).toEqual(inlined ? [] : [`${own}-tall`]);
      expect([...new Set(loaded.filter((file) => /^(maple|reeds)/.test(file)))]).toEqual([name === "rain-day" ? "reeds-branch-small" : "maple-branch-small"]);
    });
