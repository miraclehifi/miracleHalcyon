import { expect, test, type Page } from "@playwright/test";

// 季节画面（season-scenes.md，US-11）。组合用存储预先设好；数据：reader-fixture 的 hello
const scene = (page: Page) => page.locator("[data-season-scene]");
const set = (page: Page, season: string, weather: string, theme: string, ambience?: "off") =>
  page.addInitScript(
    ([s, w, t, a]) => {
      sessionStorage.setItem("season", s!);
      sessionStorage.setItem("weather", w!);
      localStorage.setItem("theme", t!);
      if (a) localStorage.setItem("ambience", a);
    },
    [season, weather, theme, ambience],
  );
// 画布某块区域的平均不透明度（0–255）
const inkIn = (page: Page, area: { x: number; y: number; width: number; height: number }) =>
  page.locator("[data-scene-canvas]").evaluateAll((canvases, { x, y, width, height }) => {
    let sum = 0;
    for (const canvas of canvases as HTMLCanvasElement[]) {
      const ratio = canvas.width / document.documentElement.clientWidth;
      const { data } = canvas.getContext("2d")!.getImageData(x * ratio, y * ratio, width * ratio, height * ratio);
      for (let i = 3; i < data.length; i += 4) sum += data[i] / (data.length / 4);
    }
    return sum;
  }, area);

test.use({ viewport: { width: 1920, height: 1080 } });

// [TC-US11-01][SC-SCENE-01]
for (const season of ["spring", "summer", "autumn", "winter"])
  test(`[TC-US11-01] ${season} 的四种组合都有画面，无脚本报错`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const weather of ["clear", "overcast"])
      for (const theme of ["light", "dark"]) {
        await set(page, season, weather, theme);
        await page.goto("/");
        await expect(scene(page)).toHaveAttribute("data-scene", `${season}-${weather}-${theme}`);
        await expect(scene(page)).toHaveAttribute("aria-hidden", "true");
        await expect(page.locator("[data-branch]").first()).toBeAttached();
        // 有插画版的组合不用画布：painted.css 的显示条件
        const painted = page.locator(`[data-painted="${season}"]`);
        if ((await scene(page).evaluate((el) => getComputedStyle(el).display)) === "none") await expect(painted).toBeVisible();
        else await expect.poll(() => inkIn(page, { x: 0, y: 90, width: 1920, height: 560 })).toBeGreaterThan(0);
      }
    expect(errors).toEqual([]);
  });

// [TC-US11-03][SC-SCENE-03]
test("[TC-US11-03] 夜晚暖光跟着鼠标，亮色没有夜色", async ({ page }) => {
  await set(page, "autumn", "clear", "dark");
  await page.goto("/posts/hello"); // 首页四季都是插画，矢量画面在文章页
  await expect(scene(page)).toHaveAttribute("data-on", "");
  const veil = page.locator("[data-scene-veil]");
  await expect(veil).toBeVisible();
  await page.mouse.move(200, 300);
  await page.mouse.move(240, 320);
  const lightX = () => veil.evaluate((el) => parseFloat((el as HTMLElement).style.getPropertyValue("--light-x")));
  await expect.poll(lightX).toBeGreaterThan(230);
  await expect.poll(lightX, { timeout: 15_000 }).toBeLessThan(250); // 无显卡的 WebKit 每秒只有几帧
  await page.getByRole("banner").getByRole("button", { name: /^主题：/ }).click();
  await expect(veil).toBeHidden();
});

// [TC-US11-05][SC-SCENE-05]
test("[TC-US11-05] 雨不压文字；文章页停下后不再逐帧计算，滚动恢复", async ({ page }) => {
  await set(page, "autumn", "overcast", "dark");
  await page.goto("/posts/hello");
  const article = (await page.locator("main article").boundingBox())!;
  const intro = { ...article, height: Math.min(article.height, 1000 - article.y) };
  const side = { x: 40, y: intro.y, width: 400, height: intro.height };
  await expect.poll(() => inkIn(page, side)).toBeGreaterThan(0.1);
  // 雨刚下起来时两侧还稀，等它下匀
  const share = async () => (await inkIn(page, { x: intro.x + 24, y: intro.y + 24, width: intro.width - 48, height: intro.height - 48 })) / (await inkIn(page, side));
  await expect.poll(share).toBeLessThan(0.25);

  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-running", "");
  await expect(scene(page)).not.toHaveAttribute("data-running", { timeout: 15_000 });
  await page.evaluate(() => window.scrollTo(0, 60));
  await expect(scene(page)).toHaveAttribute("data-running", "");
});

// [TC-US11-06][SC-SCENE-06]
test("[TC-US11-06] 总开关关闭：首页没有画面，文章页恢复原来的树枝；可重新打开", async ({ page }) => {
  await set(page, "winter", "overcast", "light", "off");
  await page.goto("/");
  await expect(scene(page)).toBeHidden();
  await page.goto("/posts/hello");
  await expect(page.locator("[data-leaf]").first()).toBeAttached({ timeout: 15_000 });
  await expect(page.locator('[data-scene-canvas="lit"]')).toBeHidden();
  await expect(scene(page)).not.toHaveAttribute("data-running");
});

test("[TC-US11-06] 减弱动效为静止画面；窄屏首页没有树枝；其他页面没有场景", async ({ page }) => {
  await set(page, "autumn", "overcast", "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/posts/hello");
  await expect(scene(page)).toHaveAttribute("data-on", "");
  await expect(scene(page)).not.toHaveAttribute("data-running");
  await expect.poll(() => inkIn(page, { x: 0, y: 90, width: 1920, height: 560 })).toBeGreaterThan(0);

  await page.setViewportSize({ width: 1279, height: 900 });
  await page.goto("/");
  await expect(scene(page)).toHaveAttribute("data-on", "");
  await expect(page.locator("[data-branch]")).toHaveCount(0);
  await page.goto("/posts/hello");
  await expect(scene(page)).not.toHaveAttribute("data-on");

  for (const path of ["/posts", "/media", "/nowhere"]) {
    await page.goto(path);
    await expect(scene(page)).toHaveCount(0);
  }
});
