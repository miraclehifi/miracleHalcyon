import { expect, test, type Page } from "@playwright/test";

// 05 树荫的插画版与小猫（season-scenes.md"插画版"、reader-home.md"底部"，US-11 BH-07）
const painted = (page: Page) => page.locator('[data-painted="summer"]');
const fallen = (page: Page) => painted(page).getAttribute("data-falling");
const cat = (page: Page) => page.locator("[data-painted-cat]");
const mood = (page: Page) => painted(page).locator("[data-painted-resident]");
const trigger = (page: Page) => page.getByRole("button", { name: /^季节、天气与昼夜：/ });
const set = (page: Page, season = "summer") =>
  page.addInitScript((value) => {
    if (sessionStorage.getItem("season")) return;
    sessionStorage.setItem("season", value);
    sessionStorage.setItem("weather", "clear");
    localStorage.setItem("theme", "light");
  }, season);
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};
// 小猫在屏幕上的中心
const middle = async (page: Page) => {
  const { x, y, width, height } = (await cat(page).boundingBox())!;
  return { x: x + width / 2, y: y + height / 2, width, height, left: x, top: y };
};

test.use({ viewport: { width: 1440, height: 819 } });

// [TC-US11-07][SC-SCENE-07]
test("[TC-US11-07] 点空白处小猫醒来、落几片叶，约 3.4 秒后又睡着", async ({ page }) => {
  const errors = errorsOf(page);
  await set(page);
  await page.goto("/");
  await expect(painted(page)).toBeVisible();
  await expect(page.locator("[data-season-scene]")).toBeHidden();
  await expect(mood(page)).toHaveAttribute("data-mood", "asleep");
  await expect(painted(page).locator("canvas")).toBeVisible();

  await page.mouse.click(1100, 640);
  await expect(mood(page)).toHaveAttribute("data-mood", "awake");
  await expect.poll(async () => Number(await fallen(page))).toBeGreaterThan(0);
  await expect(mood(page)).toHaveAttribute("data-mood", "asleep", { timeout: 6000 });
  await expect(painted(page)).toHaveAttribute("data-falling", "0", { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test("[TC-US11-07] 在头上来回移动是抚摸，移开后恢复；点文字不叫醒", async ({ page }) => {
  await set(page);
  await page.goto("/");
  await expect(mood(page)).toHaveAttribute("data-mood", "asleep");
  const { left, top, width, height } = await middle(page);
  // 边摸边看：停手后很快恢复，无显卡的 WebKit 帧率低，摸完再看就错过了
  await expect
    .poll(
      async () => {
        for (let i = 0; i < 20; i++) {
          await page.mouse.move(left + width * (i % 2 ? 0.1 : 0.27), top + height * 0.35, { steps: 3 });
          if ((await mood(page).getAttribute("data-mood")) === "petted") return "petted";
        }
        return "";
      },
      { timeout: 15_000 },
    )
    .toBe("petted");
  await page.mouse.move(700, 700);
  await expect(mood(page)).toHaveAttribute("data-mood", "asleep");
  await page.locator("main p").first().click();
  await page.waitForTimeout(200);
  await expect(mood(page)).toHaveAttribute("data-mood", "asleep");
});

test("[TC-US11-07] 换到下一季插画收起、秋季的出现；其他组合与文章页不显示也不下载", async ({ page }) => {
  await set(page);
  await page.goto("/");
  await expect(mood(page)).toHaveAttribute("data-mood", "asleep");
  await trigger(page).click();
  await page.getByRole("button", { name: /^下一季：/ }).click();
  await expect(painted(page)).toBeHidden();
  await expect(page.locator('[data-painted="autumn"]')).toBeVisible();
  await expect(page.locator("[data-season-scene]")).toHaveAttribute("data-scene", "autumn-clear-light");

  const art: string[] = [];
  page.on("request", (request) => {
    if (/\/(kitten|right-branch|sky|left)\.([^/]*\.)?(webp|js)/.test(request.url())) art.push(request.url());
  });
  await page.reload();
  await expect(page.locator("[data-season-scene]")).toHaveAttribute("data-on", "");
  await page.goto("/posts/hello");
  await page.waitForLoadState("load");
  await expect(painted(page)).toHaveCount(0);
  expect(art).toEqual([]);
});

test("[TC-US11-07] 减弱动效与没有 WebGL2 时是静态图，点击无反应", async ({ page }) => {
  const errors = errorsOf(page);
  await set(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const still = async () => {
    await expect(painted(page)).toBeVisible();
    await page.mouse.click(1100, 640);
    await page.waitForTimeout(500);
    await expect(mood(page)).not.toHaveAttribute("data-mood");
    await expect(painted(page).locator("canvas")).toHaveCount(0);
    expect(await cat(page).locator("[data-painted-still]").evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("kitten");
  };
  await still();
  expect(await painted(page).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === "webgl2" ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.reload();
  await still();
  expect(errors).toEqual([]);
});

// [TC-US11-08][SC-SCENE-07]
for (const [width, height] of [
  [390, 844],
  [360, 640],
  [820, 1180],
])
  test(`[TC-US11-08] ${width}×${height}：小猫在简介下方，没有页脚，季节入口可用`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await set(page);
    await page.goto("/");
    await expect(mood(page)).toHaveAttribute("data-mood", "asleep");
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    const box = await page.evaluate(() => {
      const of = (name: string) => document.querySelector(name)!.getBoundingClientRect();
      return {
        intro: of("main section p:last-child").bottom,
        branch: of('[data-painted="summer"] [data-painted-branch]').top,
        cat: of("[data-painted-cat]").top,
        right: of("[data-painted-cat]").right,
        entry: of("[data-ambience-trigger]").top,
        catBottom: of("[data-painted-cat]").bottom,
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(box.cat).toBeGreaterThan(box.intro + 20);
    expect(box.branch).toBeGreaterThan(box.intro - 24); // 枝条图上缘是空的
    expect(box.catBottom).toBeLessThan(box.entry);
    expect(box.right).toBeLessThanOrEqual(width);
    expect(box.over).toBe(0);

    await trigger(page).click();
    const panel = page.getByRole("group", { name: "季节、天气与昼夜", exact: true });
    await expect(panel).toBeVisible();
    const { x, width: wide } = (await panel.boundingBox())!;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + wide).toBeLessThanOrEqual(width);
  });
