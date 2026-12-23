import { expect, test, type Page } from "@playwright/test";

// 文章列表页两侧灯泡（reader-post-list.md"两侧灯泡"，US-04 BH-11–14）。数据：reader-fixture
const side = (page: Page, name: "left" | "right") => page.locator(`[data-bulb-side="${name}"] [data-bulb]`);
const all = (page: Page) => page.locator("[data-bulb]");
const scrollTo = (page: Page, ratio: number) =>
  page.evaluate((r) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * r), ratio);
const transforms = (page: Page) => all(page).evaluateAll((els) => els.map((el) => (el as SVGElement).style.transform));

async function waitSettled(page: Page) {
  await expect(page.locator("[data-falling-bulbs]")).toHaveAttribute("data-settled", "", { timeout: 25_000 });
}

// 逐个打碎；直接派发点击，不受灯泡互相遮挡影响。返回打碎前停电层是否一直没出现
async function breakAll(page: Page) {
  const scene = page.locator("[data-blackout]");
  const next = page.locator("[data-bulb]:not([data-broken]) use").first();
  await expect(all(page)).toHaveCount(40, { timeout: 15_000 });
  await next.dispatchEvent("click", { clientX: 200, clientY: 900 });
  await expect(scene).toBeHidden();
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const left = [...document.querySelectorAll("[data-bulb]:not([data-broken]) use")];
          left[0]?.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 200, clientY: 900 }));
          return left.length;
        }),
      { intervals: [50], timeout: 15_000 },
    )
    .toBe(0);
  await expect(scene).toBeVisible();
}

async function expectColourful(page: Page) {
  await expect(page.locator("[data-blackout]")).toBeHidden();
  await expect(all(page)).toHaveCount(40, { timeout: 15_000 });
  await expect(page.locator("[data-bulb][data-broken]")).toHaveCount(0);
  // 灯丝与玻璃同色系：两者按颜色一一对应
  const pairs = await all(page).evaluateAll((els) => els.map((el) => ["--bulb-glass", "--bulb-filament"].map((name) => getComputedStyle(el).getPropertyValue(name))));
  const [glass, filament, both] = [pairs.map(([g]) => g), pairs.map(([, f]) => f), pairs.map((pair) => pair.join())].map((list) => new Set(list).size);
  expect(glass).toBeGreaterThan(1);
  expect([filament, both]).toEqual([glass, glass]);
}

test.use({ viewport: { width: 1920, height: 1080 } });

// [TC-US04-11][SC-BROWSE-11]
test("[TC-US04-11] 两侧灯泡落下后堆在屏幕底部，每次滚动都重新落下", async ({ page }) => {
  test.slow();
  await page.goto("/posts");
  await expect(all(page)).toHaveCount(0);

  await scrollTo(page, 0.4);
  await expect.poll(() => side(page, "left").count()).toBeGreaterThan(0);
  await expect.poll(() => side(page, "right").count()).toBeGreaterThan(0);
  expect(await side(page, "left").count()).toBeLessThan(20);

  await scrollTo(page, 1);
  await expect(side(page, "left")).toHaveCount(20, { timeout: 15_000 });
  await expect(side(page, "right")).toHaveCount(20, { timeout: 15_000 });
  await waitSettled(page);

  // 图形中心在正文列之外、贴着视口底部（页脚也不把它顶上去）
  const expectAtBottom = async () => {
    const { centers, width, overflowX } = await page.evaluate(() => ({
      centers: [...document.querySelectorAll("[data-bulb]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }),
      width: document.documentElement.clientWidth,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    const contentLeft = (width - 896) / 2;
    for (const { x, y } of centers) {
      expect(x > 0 && x < width && (x < contentLeft || x > contentLeft + 896)).toBe(true);
      expect(y).toBeLessThan(1080 - 15);
      expect(y).toBeGreaterThan(1080 - 320);
    }
    expect(Math.max(...centers.map(({ y }) => y))).toBeGreaterThan(1080 - 45);
    expect(overflowX).toBe(0);
  };
  await expectAtBottom();

  // 页脚文字在正文列内，不被灯泡挡住
  const text = (await page.locator("footer p").first().boundingBox())!;
  expect(text.x).toBeGreaterThanOrEqual((await page.evaluate(() => document.documentElement.clientWidth) - 896) / 2);

  // 往回滚：数量不减，灯泡弹起后重新落下
  const before = await transforms(page);
  await scrollTo(page, 0);
  await expect(page.locator("[data-falling-bulbs]")).not.toHaveAttribute("data-settled");
  await expect.poll(async () => (await transforms(page)).filter((t, i) => t !== before[i]).length).toBeGreaterThan(20);
  await waitSettled(page);
  await expect(all(page)).toHaveCount(40);
  await expectAtBottom();
});

// [TC-US04-11] 不足一屏的页面不能滚动，打开就落下
test("[TC-US04-11] 页面不足一屏时灯泡直接落下", async ({ page }) => {
  await page.goto("/posts/page/3");
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await expect.poll(() => all(page).count()).toBeGreaterThan(4);
});

// [TC-US04-16][SC-BROWSE-15]
test("[TC-US04-16] 灯泡全碎后停电，点灯恢复并落下彩色灯泡", async ({ page }) => {
  test.slow();
  await page.goto("/posts");
  await scrollTo(page, 1);
  await breakAll(page);

  // 手电筒跟随鼠标；停电层不挡链接
  await page.mouse.move(960, 500);
  const scene = page.locator("[data-blackout]");
  await expect.poll(() => scene.evaluate((el) => [el.style.getPropertyValue("--torch-x"), el.style.getPropertyValue("--torch-y")])).toEqual(["960px", "500px"]);
  const link = (await page.getByRole("link", { name: "下一页" }).boundingBox())!;
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.textContent?.trim(), [link.x + link.width / 2, link.y + link.height / 2])).toBe("下一页");

  // 灯泡垂下后一直轻轻摇晃，按坐标点
  const lamp = page.getByRole("button", { name: "lights --on" });
  await expect.poll(async () => (await lamp.boundingBox())!.y, { timeout: 10_000 }).toBeGreaterThan(-5);
  const box = (await lamp.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7);
  await expectColourful(page);
});

// [TC-US04-12][SC-BROWSE-12]
test("[TC-US04-12] 窄视口与标签页没有灯泡，也不加载物理引擎", async ({ page }) => {
  const physics: string[] = [];
  page.on("request", (request) => {
    if (/bulb-physics/.test(request.url())) physics.push(request.url());
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/posts");
  await scrollTo(page, 1);
  await page.waitForTimeout(500);
  await expect(all(page)).toHaveCount(0);
  expect(physics).toEqual([]);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await scrollTo(page, 1);
  await expect.poll(() => all(page).count()).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(all(page)).toHaveCount(0);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/tags/astro");
  await scrollTo(page, 1);
  await page.waitForTimeout(500);
  await expect(all(page)).toHaveCount(0);
});

test.describe("减弱动效", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  // [TC-US04-13][SC-BROWSE-13]
  test("[TC-US04-13] 直接显示堆好的灯泡，位置不再变化", async ({ page }) => {
    await page.goto("/posts");
    await expect(all(page)).toHaveCount(40);
    const before = await transforms(page);
    await page.waitForTimeout(500);
    expect(await transforms(page)).toEqual(before);
  });

  // [TC-US04-14][SC-BROWSE-14]
  test("[TC-US04-14] 点击灯泡碎裂", async ({ page }) => {
    await page.goto("/posts");
    await expect(all(page)).toHaveCount(40);
    const layer = page.locator("[data-falling-bulbs]");
    await expect(layer).toHaveAttribute("aria-hidden", "true");
    await expect(layer.locator("a, button, [tabindex]")).toHaveCount(0);

    // 取一个中心点没有被别的灯泡盖住的灯泡
    const point = await all(page).evaluateAll((els) => {
      for (const el of els) {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (document.elementFromPoint(x, y)?.closest("[data-bulb]") === el) return { x, y };
      }
      return null;
    });
    expect(point).not.toBeNull();
    await page.mouse.click(point!.x, point!.y);
    const broken = page.locator("[data-bulb][data-broken]");
    // 挨着的灯泡可能跟着碎（减弱动效时同时碎）
    await expect(broken).not.toHaveCount(0);
    const count = await broken.count();
    await expect(broken.first().locator("use")).toHaveAttribute("href", "#bulb-broken");
    // 破碎即熄灭：玻璃换成页面底色，只有灯丝保留主题色
    const colors = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("i"));
      const resolve = (name: string) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const [glass, filament, bg] = ["--bulb-glass", "--bulb-filament", "--bg"].map(resolve);
      probe.remove();
      const used = (id: string) => [...document.querySelectorAll(`${id} path`)].flatMap((el) => [getComputedStyle(el).fill, getComputedStyle(el).stroke]);
      return { glass, filament, bg, whole: used("#bulb"), broken: used("#bulb-broken"), core: used("#bulb-core") };
    });
    expect(colors.whole).toContain(colors.glass);
    expect(colors.broken).not.toContain(colors.glass);
    expect(colors.broken).toContain(colors.bg);
    expect(colors.core).toContain(colors.filament);
    await page.mouse.click(point!.x, point!.y);
    await expect(broken).toHaveCount(count);
  });

  // [TC-US04-16][SC-BROWSE-15]
  test("[TC-US04-16] 停电只淡入淡出，按 Esc 恢复", async ({ page }) => {
    await page.goto("/posts");
    await breakAll(page);
    const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && /^blackout-(flicker|drop|swing)$/.test(a.animationName)).length);
    expect(await moving()).toBe(0);
    await page.keyboard.press("Escape");
    await expectColourful(page);
    await expect(page.locator("[data-falling-bulbs]")).toHaveAttribute("data-settled", "");

    // 彩色灯泡再次全碎，灯丝同样熄灭
    await breakAll(page);
    const lit = await all(page).evaluateAll((els) => els.filter((el) => getComputedStyle(el).getPropertyValue("--bulb-filament").trim() !== "transparent").length);
    expect(lit).toBe(0);
  });
});
