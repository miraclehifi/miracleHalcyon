import { expect, test, type Page } from "@playwright/test";

// 季节 / 天气 / 昼夜切换（reader-shell.md"季节与天气"，US-01 BH-12、BH-13）
const NOON = new Date("2026-12-24T12:00:00+08:00");
const html = (page: Page) => page.locator("html");
const trigger = (page: Page) => page.getByRole("button", { name: /^季节、天气与昼夜：/ });
const panel = (page: Page) => page.getByRole("group", { name: "季节、天气与昼夜", exact: true });
const next = (page: Page) => page.getByRole("button", { name: /^下一季：/ });
const themeToggle = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^主题：/ });
// 单选项的 input 视觉隐藏，点它的文字标签
const pick = (page: Page, group: string, option: string) =>
  panel(page).getByRole("radiogroup", { name: group }).getByText(option, { exact: true }).click();
const radio = (page: Page, group: string, option: string) =>
  panel(page).getByRole("radiogroup", { name: group }).getByRole("radio", { name: option, exact: true });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOON); // 只固定日期，计时器照常走
  await page.emulateMedia({ colorScheme: "light" });
});

// [TC-US01-12][SC-SHELL-12][SC-SHELL-13]
test("[TC-US01-12] 季节逐季前进，连续点击与回到自动都不跳季", async ({ page }) => {
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-season", "winter");
  await expect(html(page)).toHaveAttribute("data-weather", /^(clear|overcast)$/);
  await expect(trigger(page)).toHaveAccessibleName(/冬 · [晴阴] · 昼$/);
  await page.evaluate(() => {
    const w = window as unknown as { seasons: string[] };
    w.seasons = [];
    document.addEventListener("ambiencechange", (event) => {
      const { dimension, from, to } = (event as CustomEvent<Record<string, string>>).detail;
      if (dimension === "season") w.seasons.push(`${from}>${to}`);
    });
  });
  const seasons = () => page.evaluate(() => (window as unknown as { seasons: string[] }).seasons);

  await trigger(page).click();
  const auto = panel(page).getByRole("button", { name: "自动", exact: true });
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  await expect(next(page)).toHaveAccessibleName("下一季：春");
  await next(page).click();
  await expect(html(page)).toHaveAttribute("data-season", "spring");
  await expect(next(page)).toHaveAccessibleName("下一季：夏");
  await expect(auto).toHaveAttribute("aria-pressed", "false");
  await next(page).dblclick();
  await expect(html(page)).toHaveAttribute("data-season", "autumn");
  await auto.click();
  await expect(html(page)).toHaveAttribute("data-season", "winter");
  expect(await seasons()).toEqual(["winter>spring", "spring>summer", "summer>autumn", "autumn>winter"]);
  await expect(auto).toHaveAttribute("aria-pressed", "true");
});

test("[TC-US01-12] 季节与天气跨页、刷新保持，首屏即生效；新标签页回到自动", async ({ page, context }) => {
  await page.goto("/");
  await trigger(page).click();
  await pick(page, "天气", "阴");
  await next(page).click();
  await expect(html(page)).toHaveAttribute("data-weather", "overcast");
  await expect(html(page)).toHaveAttribute("data-season", "spring");
  await expect(trigger(page)).toHaveAccessibleName(/春 · 阴 · 昼$/);

  // 首屏：内联脚本在样式之前，正文解析出来时属性已在
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      const { season, weather } = document.documentElement.dataset;
      (window as unknown as { first: string }).first = `${season} ${weather}`;
    }).observe(document, { childList: true, subtree: true });
  });
  for (const go of [() => page.goto("/posts"), () => page.reload()]) {
    await go();
    expect(await page.evaluate(() => (window as unknown as { first: string }).first)).toBe("spring overcast");
  }
  await trigger(page).click();
  await expect(radio(page, "天气", "阴")).toBeChecked();

  const other = await context.newPage();
  await other.clock.setFixedTime(NOON);
  await other.goto(page.url());
  await expect(html(other)).toHaveAttribute("data-season", "winter");
  await other.close();
});

test("[TC-US01-12] 昼夜与顶栏主题双向同步，可回到跟随系统", async ({ page }) => {
  await page.goto("/");
  await trigger(page).click();
  await expect(radio(page, "昼夜", "跟随系统")).toBeChecked();
  await pick(page, "昼夜", "夜");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(themeToggle(page)).toHaveAccessibleName("主题：暗色");
  await expect(radio(page, "昼夜", "夜")).toBeChecked();
  await expect(html(page)).not.toHaveAttribute("data-theme-vt");

  await themeToggle(page).click();
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await expect(html(page)).not.toHaveAttribute("data-theme-vt");
  await trigger(page).click();
  await expect(radio(page, "昼夜", "昼")).toBeChecked();

  await pick(page, "昼夜", "跟随系统");
  await expect(html(page)).not.toHaveAttribute("data-theme");
  await expect(radio(page, "昼夜", "跟随系统")).toBeChecked();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(trigger(page)).toHaveAccessibleName(/夜$/);
  await expect(themeToggle(page)).toHaveAccessibleName("主题：暗色");
});

test("[TC-US01-12] 总开关关闭后长期有效，入口仍在", async ({ page, context }) => {
  await page.goto("/");
  await trigger(page).click();
  await panel(page).getByText("显示季节与天气").click();
  await expect(html(page)).toHaveAttribute("data-ambience", "off");
  await expect(next(page)).toBeDisabled();
  await expect(radio(page, "天气", "晴")).toBeDisabled();
  await expect(radio(page, "昼夜", "夜")).toBeEnabled();
  await expect(trigger(page)).toHaveAccessibleName(/季节天气已关 · 昼$/);

  const other = await context.newPage();
  await other.clock.setFixedTime(NOON);
  await other.goto(new URL("/posts", page.url()).href);
  await expect(html(other)).toHaveAttribute("data-ambience", "off");
  await trigger(other).click();
  const all = panel(other).getByRole("switch", { name: "显示季节与天气" });
  await expect(all).not.toBeChecked();
  await all.click();
  await expect(html(other)).toHaveAttribute("data-ambience", "on");
  await expect(trigger(other)).toHaveAccessibleName(/冬 · [晴阴] · 昼$/);
  await other.close();
});

// [TC-US01-13][SC-SHELL-12]
test("[TC-US01-13] 键盘操作与关闭方式", async ({ page }) => {
  await page.goto("/");
  await trigger(page).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(trigger(page)).toHaveAttribute("aria-expanded", "true");
  await radio(page, "天气", "自动").focus();
  await page.keyboard.press("ArrowRight");
  await expect(radio(page, "天气", "晴")).toBeChecked();
  await expect(html(page)).toHaveAttribute("data-weather", "clear");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();

  await trigger(page).click();
  await expect(panel(page)).toBeVisible();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(panel(page)).toBeHidden();

  await trigger(page).click();
  await radio(page, "天气", "晴").focus();
  await themeToggle(page).focus();
  await expect(panel(page)).toBeHidden();
  await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
});

test("[TC-US01-13] 手机点击区与面板位置；减弱动效时立即到达", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await trigger(page).click();
  const targets = [trigger(page), ...(await panel(page).locator("button, label").all())];
  expect(targets).toHaveLength(10); // 入口 + 自动、下一季 + 天气 3 + 昼夜 3 + 总开关
  for (const target of targets) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const box = (await panel(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  const reached = await page.evaluate(() => {
    const button = document.querySelector<HTMLButtonElement>("[data-season-advance]")!;
    button.click();
    button.click();
    return document.documentElement.dataset.season;
  });
  expect(reached).toBe("summer");
});

test("[TC-US01-13] 后台没有季节与天气", async ({ page }) => {
  await page.goto("/admin/login");
  await expect(trigger(page)).toHaveCount(0);
  for (const name of ["data-season", "data-weather", "data-ambience"]) await expect(html(page)).not.toHaveAttribute(name);
});
