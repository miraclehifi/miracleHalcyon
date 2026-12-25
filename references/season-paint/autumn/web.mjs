// 秋季的远景、居民、浮叶与静态图：node web.mjs <工作目录> → src/assets/season/autumn/*.webp 与 src/components/reader/scene/painted/autumn/cells.json。会动的枝叶见 atlas.mjs
// 先备好：node paint.mjs <工作目录> loose；node paint.mjs <工作目录> plain；WEB=1 node compose.mjs <工作目录> 09 10 11 12
// 静态图只在减弱动效或没有 WebGL2 时用。坐标为设计稿像素（1440×819），静态图的范围同时写在 PaintedAutumn.astro
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderAll, sharp, svgDoc } from "./render.mjs"; import { load, nightLeaf, toPng } from "../scenes/kit.mjs"; import * as R from "./reeds.mjs"; import { LOOSE } from "./paint.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url)), OUT = at("src/assets/season/autumn/"), O = process.argv[2] + "/", L = (id, name) => `${O}web/${id}/${name}.png`;
mkdirSync(OUT, { recursive: true }); const W = 1440, H = 819, WEBP = { effort: 6, smartSubsample: true };
const NIGHT = { stops: [[0, "#0c1120"], [0.3, "#1b213b"], [0.55, "#373352"], [0.8, "#4d4262"], [1, "#72678a"]], dim: 0.52 }; // 同 compose.mjs 的 LEAFN
const sizes = [], save = async (name, image, options) => { await sharp(image).webp({ ...WEBP, ...options }).toFile(`${OUT}${name}.webp`); sizes.push(`${name} ${(statSync(`${OUT}${name}.webp`).size / 1024) | 0}`); };
const empty = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).png().toBuffer();
const stack = (base, list) => sharp(base).composite(list.map((input) => (Buffer.isBuffer(input) || typeof input === "string" ? { input } : input))).png().toBuffer();
const cut = (file, [x, y, w, h]) => sharp(file).extract({ left: Math.round(x * 2), top: Math.round(y * 2), width: Math.round(w * 2), height: Math.round(h * 2) }).png().toBuffer();
const fit = (image, w, h) => sharp(image).resize(Math.round(w), Math.round(h), { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
const svg = (w, h, view, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}"><defs><filter id="s" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1"/></filter></defs>${body}</svg>`);

const fade = (w, h, a, b) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}"><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="${a[0]}" stop-color="#fff" stop-opacity="${a[1]}"/><stop offset="${b[0]}" stop-color="#fff" stop-opacity="${b[1]}"/></linearGradient><rect width="100%" height="100%" fill="url(#a)"/></svg>`), blend: "dest-in" });
// 栈桥的倒影往下淡出：手机上它下面还有水面，不能齐齐断开
const reflection = async () => stack(L("11", "mirror"), [fade(W, H, [772 / H, 1], [814 / H, 0])]);
// ---- 远景：两侧虚化的枝叶也合进去；手机竖着只看得到中间，另存中间那一条
const MOON = [1046, 150], TALL_MOON = [634, 566, 0.74]; // 手机上月亮挪到简介下方、枝条左边；painted/autumn.ts 的 moon 与它一致
const SKIES = [["09", "sun", 1], ["10", "moon", 0.4], ["11", "lake"], ["12", "night-lake", 0.5]];
const skies = async () => {
  const hazes = await Promise.all(["left", "right"].map((n) => load(`${O}${n}-haze.png`)));
  await Promise.all(SKIES.map(async ([id, name, keep]) => {
    const bg = await sharp(`${O}web/${id}/bg.jpg`).resize(W * 2, H * 2).png().toBuffer(), soft = keep ? await Promise.all(hazes.map((im) => toPng(keep === 1 ? im : nightLeaf({ ...im, data: im.data ? im.data.slice() : undefined, d: im.d?.slice() }, { ...NIGHT, keep })))) : [];
    const full = await stack(bg, [L(id, "back"), ...soft]);
    let bare = bg, back = L(id, "back");
    if (id === "10") { const k = TALL_MOON[2], box = [MOON[0] - 150, MOON[1] - 120, 300, 240]; back = { input: await fit(await cut(back, box), 600 * k, 480 * k), left: Math.round((TALL_MOON[0] - 150 * k) * 2), top: Math.round((TALL_MOON[1] - 120 * k) * 2) }; }
    const upright = await stack(bare, [back]);
    await Promise.all([save(`sky-${name}`, await fit(full, 1920, 1092), { quality: 82 }), sharp(upright).extract({ left: 940, top: 0, width: 1000, height: H * 2 }).resize(610).png().toBuffer().then((b) => save(`sky-${name}-tall`, b, { quality: 76 }))]);
  }));
};

// ---- 小图拼成一张：cells.json 里每块是图集的 x, y, 宽, 高 | 稿中（松鼠、小影子是原画里）的 x, y, 宽, 高
const cells = {};
const board = async (name, items, width, options) => {
  let x = 0, y = 0, row = 0; const list = [];
  for (const [key, input, box] of items) { const { width: w, height: h } = await sharp(input).metadata(); if (x + w > width) { x = 0; y += row + 4; row = 0; } list.push({ key, input, left: x, top: y, w, h, box }); x += w + 4; row = Math.max(row, h); }
  const size = [Math.max(...list.map(({ left, w }) => left + w)), y + row];
  cells[name] = { size, ...Object.fromEntries(list.map(({ key, left, top, w, h, box }) => [key, [left, top, w, h, ...box]])) };
  await save(name, await stack(await empty(...size), list.map(({ input, left, top }) => ({ input, left, top }))), { quality: 84, alphaQuality: 90, ...options });
};
const ART = [252, 252], EYE = [30, 82, 32, 32]; // 松鼠：每个稿像素两格
const squirrel = async (id, from) => {
  const body = await cut(L(id, "resident"), [...from, 126, 126]), { data } = await sharp(body).extract({ left: 40, top: 76, width: 14, height: 5 }).removeAlpha().resize(1, 1).raw().toBuffer({ resolveWithObject: true }), fur = `rgb(${[...data].join(",")})`;
  const lid = svg(64, 64, EYE.join(" "), `<ellipse cx="45" cy="98.4" rx="11.8" ry="10.6" fill="${fur}" filter="url(#s)"/><path d="M35 100Q45 109 54.5 97" fill="none" stroke="#5a3428" stroke-width="2" stroke-linecap="round"/><path d="M35 100l-2.6 1.6M54.5 97l3.2-1.4" stroke="#5a3428" stroke-width="1.3" stroke-linecap="round"/>`);
  return [["body", body, [0, 0, ...ART]], ["lid", lid, EYE]];
};
const KID = [118, 50, 64, 34];
const kidLids = async (kid) => { // 眼皮取眼睛两侧毛的颜色
  const { data, info } = await sharp(kid).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), tone = (x, y) => { const c = [0, 0, 0]; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (let k = 0; k < 3; k++) c[k] += data[((y + j) * info.width + x + i) * 4 + k] / 25; return `rgb(${c.map(Math.round).join(",")})`; };
  return svg(KID[2] * 2, KID[3] * 2, KID.join(" "), [[131, 68, 8.6, 9.8, 150, 74], [169.6, 64, 6.6, 9, 158, 74]].map(([x, y, rx, ry, fx, fy]) => `<ellipse cx="${x}" cy="${y}" rx="${rx + 1.4}" ry="${ry + 1.2}" fill="${tone(fx, fy)}" filter="url(#s)"/><path d="M${x - rx * 0.8} ${y + ry * 0.2}Q${x} ${y + ry * 0.8} ${x + rx * 0.8} ${y + ry * 0.2}" fill="none" stroke="#e9c990" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`).join(""));
};
const residents = async () => {
  await board("squirrel-sun", [...await squirrel("09", [1304, 185]), ["shade", await fit(await cut(L("09", "shade"), [1310, 298, 80, 22]), 80, 22), [1310, 298, 80, 22]]], 400);
  await board("squirrel-rain", await squirrel("11", [1192, 590.5]), 400);
  const half = async (file, box) => fit(await cut(file, box), box[2], box[3]), M = [1122, 765, 318, 54], D = [1126, 695, 314, 106], F = [1180, 698, 120, 23], P = [1140, 511, 236, 102];
  await board("dock", [["dock", await cut(L("11", "dock"), D), D], ["leaf", await cut(L("11", "leaf"), P), P], ["mirror", await half(await reflection(), M), M], ["shade", await half(L("11", "shade"), F), F]], 640);
  const hold = { halo: [710, 513, 284, 284], back: [833, 691, 206, 30], pole: [831, 621, 22, 76], lamp: [840, 629.5, 25, 56], front: [828, 688, 212, 52], gleam: [783, 719, 190, 98], upside: [826, 725, 215, 46] }, kid = await cut(L("12", "kid"), [886, 640, 116, 92]);
  const pole = await stack(await cut(L("12", "lantern"), hold.pole), [{ input: svg(44, 152, "0 0 44 152", `<rect x="18" y="17.5" width="30" height="120" fill="#fff"/>`), blend: "dest-out" }]);
  await board("boat", [["front", await cut(L("12", "boat-front"), hold.front), hold.front], ["back", await cut(L("12", "boat-back"), hold.back), hold.back], ["kid", kid, [0, 0, 232, 184]], ["pole", pole, hold.pole], ["lamp", await cut(L("12", "lantern"), hold.lamp), hold.lamp], ["lids", await kidLids(kid), KID], ["halo", await fit(await cut(L("12", "halo"), hold.halo), 96, 96), hold.halo], ["gleam", await half(L("12", "gleam"), hold.gleam), hold.gleam], ["upside", await half(L("12", "upside"), hold.upside), hold.upside]], 860, { quality: 76, alphaQuality: 80 });
};
// 浮在水上的：四片枫叶、四片细长的黄叶。网页上会压扁成平躺的样子，所以这里画成正对着人的
const afloat = async () => {
  const maple = await Promise.all([0, 1, 2, 3].map((i) => fit(`${O}fall-${i}.png`, 96, 96))), slim = ["straw", "russet", "straw", "olive"], long = 34, tall = 12, k = 3;
  const strips = await renderAll(slim.map((pal, i) => ({ w: long * k, h: tall * k, svg: svgDoc(long * k, tall * k, `0 0 ${long} ${tall}`, `<g transform="translate(${long / 2} ${tall / 2 - 1}) scale(1 1.613)">${R.floats([[0, 0, 0, 0.98 - i * 0.04, pal]])}</g>`) })));
  await board("afloat", [...maple.map((b, i) => [`maple${i}`, b, [0, 0, LOOSE, LOOSE]]), ...await Promise.all(strips.map(async (b, i) => [`reed${i}`, await sharp(b).png().toBuffer(), [0, 0, long, tall]]))], 420, { quality: 78 });
};

// ---- 静态图
const SIDE = [0, 0, 400, H], RIGHT = [1040, 0, 400, H], BRANCH = [1050, 60, 390, 410], CORNER = [1010, 330, 430, 489];
const layers = async (list) => stack(await empty(W * 2, H * 2), list);
const stills = async () => {
  const leafy = { quality: 70, alphaQuality: 75 }, width = async (image, w) => sharp(image).resize(w).png().toBuffer();
  await Promise.all([["09", "sun"], ["10", "moon"], ["12", "lamp"]].map(async ([id, name]) => { // 上下两根从同一张里分开，叠起来还是原样
    const upper = await stack(await cut(L(id, "right"), BRANCH), [fade(390, 410, [0.94, 1], [1, 0])]), y = [60 + 410 * 0.94, 470].map((v) => v / H), lower = await stack(await cut(L(id, "right"), RIGHT), [fade(400, H, [y[0], 0], [y[1], 1])]);
    await Promise.all([save(`still-${name}-left`, await width(await cut(L(id, "left"), SIDE), 600), leafy), save(`still-${name}-branch`, await width(upper, 680), leafy), save(`still-${name}-right`, await width(lower, 560), leafy)]);
  }));
  const [phone] = await renderAll([{ w: W * 2, h: H * 2, svg: svgDoc(W * 2, H * 2, `0 0 ${W} ${H}`, `<defs>${R.reedDefs}</defs>${R.PHONE.map((v, i) => R.reed(v, 130 + i, R.zone)).join("")}${R.leafStem()}`) }]), guest = ["dock", "shade", "resident", "leaf"].map((n) => L("11", n));
  const scene = async (reeds) => layers([await reflection(), ...reeds, ...guest]);
  await Promise.all([save("still-reeds-left", await width(await cut(L("11", "left"), SIDE), 600), leafy), save("still-reeds-right", await width(await cut(await scene([L("11", "right"), L("11", "reeds-back")]), RIGHT), 640), leafy), save("still-reeds-branch", await width(await cut(await scene([phone]), CORNER), 680), leafy)]);
  await save("still-squirrel", await cut(await layers([L("09", "shade"), L("09", "resident")]), [1300, 181, 140, 140]), { quality: 80, alphaQuality: 85 });
  await save("still-shadow", await cut(await layers([L("10", "shade"), L("10", "resident")]), [1300, 181, 140, 140]), { quality: 80, alphaQuality: 85 });
  await save("still-boat", await cut(await layers(["gleam", "upside", "halo", "boat-back", "lantern", "kid", "boat-front"].map((n) => L("12", n))), [700, 509, 344, 310]), { quality: 78, alphaQuality: 85 });
  await Promise.all([["09", "leaves-day", W], ["10", "leaves-night", W], ["11", "rain-day", W], ["12", "rain-night", W]].map(async ([id, name, w]) => save(`still-${name}`, await width(L(id, "weather"), w), { quality: 55, alphaQuality: 60 })));
};
const jobs = { skies, residents, afloat, stills }, want = process.argv.slice(3);
await Promise.all(Object.entries(jobs).filter(([n]) => !want.length || want.includes(n)).map(([, job]) => job()));
if (Object.keys(cells).length) writeFileSync(at("src/components/reader/scene/painted/autumn/cells.json"), JSON.stringify(cells));
console.log(sizes.sort().join("KB | "));
