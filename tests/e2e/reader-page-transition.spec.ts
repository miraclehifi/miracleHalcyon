import { expect, test, type Page } from "@playwright/test";

// 读者端页面切换（reader-shell.md"页面切换"，US-01 BH-10）。数据：reader-fixture
// 每个新页面在 pagereveal 时记录：是否有过渡、过渡就绪时顶栏的 view-transition-name、过渡伪元素上的动画与关键帧位移
type VtRecord = {
  revealed: boolean;
  headerName?: string;
  pseudos?: string[];
  newRootTransforms?: (string | null)[];
  finished?: boolean;
  headerNameAfter?: string;
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { vt?: VtRecord };
    addEventListener("pageswap", () => {
      w.vt = undefined;
    });
    addEventListener("pagereveal", async (event) => {
      const transition = (event as Event & { viewTransition: ViewTransition | null }).viewTransition;
      const record: VtRecord = { revealed: !!transition };
      w.vt = record;
      if (!transition) return;
      await transition.ready;
      const header = document.querySelector<HTMLElement>("[data-site-header]");
      record.headerName = header ? getComputedStyle(header).viewTransitionName : undefined;
      const animations = document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement);
      record.pseudos = animations.map((a) => (a.effect as KeyframeEffect).pseudoElement!);
      record.newRootTransforms = animations
        .filter((a) => (a.effect as KeyframeEffect).pseudoElement === "::view-transition-new(root)")
        .flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().map((k) => (k.transform as string | undefined) ?? null));
      await transition.finished;
      record.finished = true;
      record.headerNameAfter = header ? getComputedStyle(header).viewTransitionName : undefined;
    });
  });
});

const supportsCrossDocument = (page: Page) => page.evaluate(() => typeof CSSViewTransitionRule !== "undefined");
const record = (page: Page) => page.evaluate(() => (window as unknown as { vt?: VtRecord }).vt ?? null);
const finishedRecord = async (page: Page) => {
  await expect.poll(async () => (await record(page))?.finished ?? false).toBe(true);
  return (await record(page))!;
};

// [TC-US01-10][SC-SHELL-10] 点顶栏换页与后退：顶栏单独分层，结束后清除；新页上移 8px 淡入
test("[TC-US01-10] 换页与后退有过渡，顶栏不动", async ({ page }) => {
  await page.goto("/posts");
  const supported = await supportsCrossDocument(page);
  await page.getByRole("banner").getByRole("link", { name: "miracleHalcyon" }).click();
  await expect(page).toHaveURL(/\/$/);
  if (!supported) {
    await expect(page.getByRole("banner")).toBeVisible();
    return;
  }
  const forward = await finishedRecord(page);
  expect(forward.revealed).toBe(true);
  expect(forward.headerName).toBe("site-header");
  expect(forward.pseudos).toContain("::view-transition-old(site-header)");
  expect(forward.newRootTransforms!.some((t) => t !== null && /8px|0, 8\)/.test(t))).toBe(true);
  expect(forward.headerNameAfter).toBe("none");

  // 脚本发起的后退（浏览器界面发起的前进 / 后退由浏览器决定是否过渡）
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/posts$/);
  const back = await finishedRecord(page);
  expect(back.revealed).toBe(true);
  expect(back.headerNameAfter).toBe("none");
});

// [TC-US01-10][SC-SHELL-10] 页底点 `> cd ..`：旧页顶栏不在视口内，不单独分层，避免从屏幕外飞入
test("[TC-US01-10] 顶栏不在视口内时不分层", async ({ page }) => {
  await page.goto("/posts/hello");
  test.skip(!(await supportsCrossDocument(page)), "浏览器不支持跨文档 View Transitions");
  const back = page.getByRole("link", { name: "> cd .." });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const headerBottom = await page.evaluate(() => document.querySelector("[data-site-header]")!.getBoundingClientRect().bottom);
  expect(headerBottom).toBeLessThanOrEqual(0);
  await back.click();
  await expect(page).toHaveURL(/\/posts$/);
  const result = await finishedRecord(page);
  expect(result.headerName).toBe("site-header");
  expect(result.pseudos).not.toContain("::view-transition-old(site-header)");
});

// [TC-US01-10][SC-SHELL-10] 减弱动效：只交叉淡化，无位移
test("[TC-US01-10] 减弱动效时无位移", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/posts");
  test.skip(!(await supportsCrossDocument(page)), "浏览器不支持跨文档 View Transitions");
  await page.getByRole("banner").getByRole("link", { name: "miracleHalcyon" }).click();
  await expect(page).toHaveURL(/\/$/);
  const result = await finishedRecord(page);
  expect(result.revealed).toBe(true);
  expect(result.newRootTransforms!.length).toBeGreaterThan(0);
  expect(result.newRootTransforms!.every((t) => t === null)).toBe(true);
});

// [TC-US01-10][SC-SHELL-10] 书影音页不参与：进出都直接跳转
test("[TC-US01-10] 书影音页进出不过渡", async ({ page }) => {
  await page.goto("/posts");
  test.skip(!(await supportsCrossDocument(page)), "浏览器不支持跨文档 View Transitions");
  await page.getByRole("banner").getByRole("link", { name: "书影音" }).first().click();
  await expect(page).toHaveURL(/\/media$/);
  await expect.poll(async () => (await record(page))?.revealed).toBe(false);
  await page.getByRole("banner").getByRole("link", { name: "文章" }).first().click();
  await expect(page).toHaveURL(/\/posts$/);
  await expect.poll(async () => (await record(page))?.revealed).toBe(false);
});

// [TC-US01-10][SC-SHELL-10] 换页后主题切换：顶栏不单独分层；后台不启用页面过渡
test("[TC-US01-10] 主题切换不受影响、后台不启用", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const supported = await supportsCrossDocument(page);
  await page.getByRole("banner").getByRole("link", { name: "文章" }).first().click();
  await expect(page).toHaveURL(/\/posts$/);
  if (supported) await finishedRecord(page);

  const pseudos = await page.evaluate(async () => {
    const seen = new Set<string>();
    const watch = () => {
      for (const a of document.getAnimations()) {
        const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement;
        if (pseudo) seen.add(pseudo);
      }
      if (document.documentElement.dataset.themeVt) requestAnimationFrame(watch);
    };
    document.querySelector<HTMLButtonElement>("[data-theme-toggle]")!.click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    watch();
    await new Promise((resolve) => setTimeout(resolve, 600));
    return [...seen];
  });
  expect(pseudos.some((p) => p.includes("site-header"))).toBe(false);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const hasRule = (p: Page) =>
    p.evaluate(() =>
      [...document.styleSheets].some((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.startsWith("@view-transition"))),
    );
  expect(await hasRule(page)).toBe(supported);
  await page.goto("/admin/login");
  expect(await hasRule(page)).toBe(false);
});
