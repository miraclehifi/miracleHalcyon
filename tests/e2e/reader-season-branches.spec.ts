import { expect, test, type Page } from "@playwright/test";

// 四季枝叶与换季过渡（season-scenes.md，US-11 BH-01、BH-02）
const KINDS: Record<string, string[]> = { spring: ["blossom", "bud", "sprig"], summer: ["blade"], autumn: ["maple", "oval"], winter: ["drift"], off: ["leaf"] };
const attached = (page: Page) => page.locator("[data-leaf][data-out]:not([data-falling] *, [data-shedding] *)");
const crowns = (page: Page) => page.locator("[data-crown]");
const kinds = (page: Page) => page.locator("[data-leaf]").evaluateAll((els) => [...new Set(els.map((el) => (el as SVGElement).dataset.kind!))].sort());
const stems = (page: Page) => page.locator("[data-branch]").evaluateAll((els) => els.map((el) => el.getAttribute("d")));

// 只测树枝：直接改 <html> 上的状态并发出切换事件，与页脚开关的效果相同
const change = (page: Page, dimension: "season" | "ambience", to: string) =>
  page.evaluate(
    ([dimension, to]) => {
      const { dataset } = document.documentElement;
      const from = dataset[dimension];
      dataset[dimension] = to;
      document.dispatchEvent(new CustomEvent("ambiencechange", { detail: { dimension, from, to } }));
    },
    [dimension, to],
  );
const open = async (page: Page, path: string, season: string) => {
  await page.addInitScript((value) => {
    sessionStorage.setItem("season", value);
    sessionStorage.setItem("weather", "clear");
  }, season);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(path);
  await expect(page.locator("[data-leaf]").first()).toBeAttached({ timeout: 15_000 });
};
// 首页叶子全部展开
const full = async (page: Page) => {
  await expect
    .poll(
      () =>
        page
          .locator("[data-growing-branches]")
          .evaluate(
            (el) => el.querySelectorAll("[data-leaf]:not([data-out])").length + el.getAnimations({ subtree: true }).filter(({ playState }) => playState === "running").length,
          ),
      { timeout: 20_000 },
    )
    .toBe(0);
};

// [TC-US11-02][SC-SCENE-02] 换季部分
test("[TC-US11-02] 首页树枝在视口以内、不碰简介；换季后旧叶退场，新叶为该季叶形，枝条不变", async ({ page }) => {
  await open(page, "/", "spring");
  await full(page);
  expect(await kinds(page)).toEqual(KINDS.spring);
  const outside = await page.evaluate(() => {
    const intro = document.querySelector("[data-scene-avoid]")!.getBoundingClientRect();
    return [...document.querySelectorAll("[data-leaf]")].filter((leaf) => {
      const { left, right, bottom } = leaf.getBoundingClientRect();
      return bottom > window.innerHeight + 1 || (right > intro.left && left < intro.right);
    }).length;
  });
  expect(outside).toBe(0);

  const shape = await stems(page);
  for (const season of ["summer", "autumn", "winter"]) {
    await change(page, "season", season);
    await expect(page.locator("[data-shedding]")).toHaveCount(0);
    await expect(crowns(page)).toHaveCount(2);
    expect(await kinds(page)).toEqual(KINDS[season]);
    await full(page);
    expect(await stems(page)).toEqual(shape);
  }
});

test("[TC-US11-02] 连续快速换季不堆积；关掉总开关首页不画，再打开重新长出", async ({ page }) => {
  await open(page, "/", "winter");
  const most = await page.evaluate(async () => {
    const seasons = ["spring", "summer", "autumn", "winter"];
    const { dataset } = document.documentElement;
    let most = 0;
    for (let i = 0; i < 9; i++) {
      const from = dataset.season;
      dataset.season = seasons[i % 4];
      document.dispatchEvent(new CustomEvent("ambiencechange", { detail: { dimension: "season", from, to: dataset.season } }));
      most = Math.max(most, document.querySelectorAll("[data-crown]").length);
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return most;
  });
  expect(most).toBeLessThanOrEqual(4); // 每侧最多：退场一层 + 新长一层
  await expect(crowns(page)).toHaveCount(2);
  expect(await kinds(page)).toEqual(KINDS.spring);

  await change(page, "ambience", "off");
  await expect(page.locator("[data-branch]")).toHaveCount(0);
  await change(page, "ambience", "on");
  await expect(attached(page).first()).toBeAttached();
  expect(await kinds(page)).toEqual(KINDS.spring);
});

test("[TC-US11-02] 文章页：四季枝叶不碰两侧文字，减弱动效直接换，关掉总开关换回淡绿叶", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/posts/hello", "autumn");
  for (const season of ["winter", "spring", "summer", "autumn", "off"]) {
    await change(page, season === "off" ? "ambience" : "season", season);
    await expect(crowns(page)).toHaveCount(2);
    expect(await kinds(page)).toEqual(KINDS[season]);
    expect(await attached(page).count()).toBe(await page.locator("[data-leaf]").count());
    expect(await page.evaluate(() => document.querySelector("[data-growing-branches]")!.getAnimations({ subtree: true }).length)).toBe(0);
    const overlaps = await page.evaluate(() => {
      const texts = [...document.querySelectorAll<HTMLElement>("[data-side-text] :is(a, p, span)"), document.querySelector("article")!].map((el) => el.getBoundingClientRect());
      return [...document.querySelectorAll("[data-leaf]")].filter((leaf) => {
        const a = leaf.getBoundingClientRect();
        return texts.some((b) => b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
      }).length;
    });
    expect(overlaps).toBe(0);
  }
});

// season-scenes.md"16 种组合"点击一列中树枝的部分
test("[TC-US11-02] 点空白处：秋天落叶不再长回，春天只落花瓣", async ({ page }) => {
  // 首页四季都是插画版，矢量枝叶只在文章页
  await open(page, "/posts/latest-post", "autumn");
  const grown = async () => {
    let last = -1;
    await expect
      .poll(
        async () => {
          const before = last;
          last = await attached(page).count();
          return last === before;
        },
        { intervals: [1_500], timeout: 20_000 }, // 叶子不再增加
      )
      .toBe(true);
    return last;
  };
  const falling = page.locator("[data-falling]");
  await full(page);
  const before = await grown();
  await page.mouse.click(1330, 300);
  await expect.poll(() => falling.count(), { intervals: [50] }).toBeGreaterThanOrEqual(6);
  const dropped = await falling.count();
  await expect(falling).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(3200); // 夏天的叶子 1–3 秒内长回
  await expect(attached(page)).toHaveCount(before - dropped);

  await change(page, "season", "spring");
  await expect(page.locator('[data-leaf][data-kind="blossom"][data-out]').first()).toBeVisible({ timeout: 15_000 });
  const last = await grown();
  await page.mouse.click(1330, 300);
  expect(await falling.count()).toBeGreaterThanOrEqual(6);
  await expect(attached(page)).toHaveCount(last);
});
