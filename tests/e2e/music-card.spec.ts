import { expect, test, type Page } from "@playwright/test";
import { adminApi, login } from "./support/admin";
import { waitForHydration } from "./support/hydration";

// US-14 Spotify 歌曲卡片（ADR-012）：写文章页预览与粘贴。歌曲信息接口与封面 CDN 全部打桩，不访问真实 Spotify
const ID = "4uLU6hMCjMI75M1A2tKUQC";
const COVER = "ab67616d0000b273255e131abc1410833be95673";
const TRACK = `https://open.spotify.com/track/${ID}`;
const CARD_MD = `[Never Gonna Give You Up](${TRACK}#cover=${COVER} "Rick Astley")`;
const PLACEHOLDER = `[正在获取歌曲信息…](${TRACK})`;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const preview = (page: Page) => page.getByTestId("md-preview");
const editor = (page: Page) => page.getByRole("textbox", { name: "正文" });
const card = (page: Page) => preview(page).locator("a[data-music-card]");

async function openDraft(page: Page, baseURL: string, body: string, title: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("https://i.scdn.co/image/**", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await login(page);
  const id = await adminApi(page, baseURL).create({ title: `[E2E-US14] ${title} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, body });
  await page.goto(`/admin/posts/${id}`);
  await waitForHydration(page);
}

// 派发带文本的 paste 事件；未被拦截时模拟浏览器默认行为插入文本（同 afilmory-photos.spec.ts）
async function pasteText(page: Page, text: string) {
  await editor(page).evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: data });
    if (element.dispatchEvent(event)) document.execCommand("insertText", false, value);
  }, text);
}

async function placeCaret(page: Page, offset: number) {
  await editor(page).focus();
  await editor(page).evaluate((element: HTMLTextAreaElement, at) => element.setSelectionRange(at, at), offset);
}

// 扣住接口响应，直到确认占位已写入再放行
function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => (release = resolve));
  return { promise, release };
}

async function routeTrack(page: Page, reply: { status: number; body: unknown }, hold?: Promise<void>) {
  const calls: string[] = [];
  await page.route("**/api/admin/spotify/tracks/*", async (route) => {
    calls.push(new URL(route.request().url()).pathname);
    await hold;
    await route.fulfill({ status: reply.status, contentType: "application/json", body: JSON.stringify(reply.body) });
  });
  return calls;
}

// [TC-US14-04][SC-MUSIC-04] 预览：卡片写法显示为歌曲卡片
test("[TC-US14-04] 预览中卡片写法显示为歌曲卡片", async ({ page, baseURL }) => {
  await openDraft(page, baseURL!, `推荐一首歌：\n\n${CARD_MD}\n\n结尾`, "预览");
  await expect(card(page)).toHaveAttribute("href", TRACK);
  await expect(card(page)).toHaveAccessibleName("Never Gonna Give You Up - Rick Astley（Spotify）");
  await expect(card(page).locator("img")).toHaveAttribute("src", `https://i.scdn.co/image/${COVER}`);
  await expect(card(page).locator("[data-music-title]")).toHaveText("Never Gonna Give You Up");
  await expect(card(page).locator("[data-music-artist]")).toHaveText("Rick Astley");
  const box = (await card(page).boundingBox())!;
  expect([box.width <= 520, Math.round(box.height)]).toEqual([true, 90]); // 64 封面 + 上下 12 内边距 + 1px 边框
});

// [TC-US14-01][SC-MUSIC-01] 粘贴歌曲链接（intl 段 + ?si=）：在当前行之后单独成段插入占位 → 卡片写法；可撤销
test("[TC-US14-01] 粘贴歌曲链接插入歌曲卡片", async ({ page, baseURL }) => {
  await openDraft(page, baseURL!, "第一段文字", "粘贴");
  const hold = gate();
  const calls = await routeTrack(page, { status: 200, body: { id: ID, title: "Never Gonna Give You Up", artist: "Rick Astley", cover: COVER } }, hold.promise);
  await placeCaret(page, 2);
  await pasteText(page, `  https://open.spotify.com/intl-ja/track/${ID}?si=abc123 `);

  await expect(editor(page)).toHaveValue(`第一段文字\n\n${PLACEHOLDER}`);
  hold.release();
  await expect(editor(page)).toHaveValue(`第一段文字\n\n${CARD_MD}`);
  await expect(card(page)).toHaveAttribute("href", TRACK);
  expect(calls).toEqual([`/api/admin/spotify/tracks/${ID}`]);

  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page)).toHaveValue(`第一段文字\n\n${PLACEHOLDER}`);
});

// [TC-US14-02][SC-MUSIC-02] 专辑链接、夹带文字：按普通文本粘贴，不请求接口
test("[TC-US14-02] 非歌曲链接按普通文本粘贴", async ({ page, baseURL }) => {
  await openDraft(page, baseURL!, "", "普通文本");
  const calls = await routeTrack(page, { status: 200, body: {} });
  await placeCaret(page, 0);
  const album = "https://open.spotify.com/album/6N9PS4QXF1D0OWPk0Sxtb4";
  await pasteText(page, album);
  await pasteText(page, ` 推荐 ${TRACK}`);
  await expect(editor(page)).toHaveValue(`${album} 推荐 ${TRACK}`);
  expect(calls).toEqual([]);
});

// [TC-US14-03][SC-MUSIC-03] 接口 502：占位换成歌曲页地址，提示原因
test("[TC-US14-03] 取信息失败退回链接并提示", async ({ page, baseURL }) => {
  await openDraft(page, baseURL!, "", "失败");
  await routeTrack(page, { status: 502, body: { error: { code: "UPSTREAM_UNAVAILABLE", message: "Spotify 暂时无法访问" } } });
  await placeCaret(page, 0);
  await pasteText(page, TRACK);
  await expect(editor(page)).toHaveValue(`<${TRACK}>`);
  await expect(page.getByRole("alert").filter({ hasText: "Spotify 暂时无法访问" })).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});
