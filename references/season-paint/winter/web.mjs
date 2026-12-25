// 冬季的远景、静态图与居民：node web.mjs <工作目录> → src/assets/season/winter/*.webp。会动的枝条见 atlas.mjs
// 先备好：node compose.mjs <工作目录>；PLAIN=1 node compose.mjs <工作目录> 16；UNLIT=1 node scene.mjs frost heavy <工作目录>/unlit/
// 静态图只在减弱动效或没有 WebGL2 时用。坐标为设计稿像素（1440×819），范围同时写在 PaintedWinter.astro
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resetIds } from "./lib.mjs"; import { LEFT, RIGHT } from "./layout.mjs"; import { renderAll, sharp, svgDoc } from "./render.mjs";
import { haze, MODES } from "./scene.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url)), OUT = at("src/assets/season/winter/"), O = process.argv[2] + "/";
mkdirSync(OUT, { recursive: true }); const W = 1440, H = 819, WEBP = { effort: 6, smartSubsample: true };
const done = (name) => console.log(name, `${(statSync(`${OUT}${name}.webp`).size / 1024) | 0}KB`);
const stack = (base, list) => sharp(base).composite(list.map((input) => (Buffer.isBuffer(input) || typeof input === "string" ? { input } : input))).png().toBuffer();
const empty = (w, h) => sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).png().toBuffer();
const mask = (w, h, body) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><filter id="f" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="9"/></filter></defs>${body}</svg>`), blend: "dest-in" });
const cut = (file, [x, y, w, h]) => sharp(file).extract({ left: x * 2, top: y * 2, width: w * 2, height: h * 2 }).png().toBuffer();
const LOOKS = [["13", "melt", "sky-dusk", 0.5, `${O}art/melt`], ["14", "frost", "sky-stars", 0.42, `${O}unlit/frost`], ["15", "snow", "sky-snow", 0.5, `${O}art/snow`], ["16", "heavy", "sky-deep", 0.42, `${O}unlit/heavy`]];

// 远景：天空、雪地、近处雪坡和两侧虚化的枝叶合成一张；手机竖着只看得到中间，另存中间那一条
resetIds();
const hazes = await renderAll(LOOKS.map(([, mode]) => ({ w: W, h: H, svg: svgDoc(W, H, `0 0 ${W * 3} ${H * 3}`, haze(LEFT, MODES[mode].env) + haze(RIGHT, MODES[mode].env)) })));
const skies = await Promise.all(LOOKS.map(async ([id, , name, dim], i) => {
  const soft = await sharp(await sharp(hazes[i]).blur(9).png().toBuffer()).resize(W * 2, H * 2).linear([1, 1, 1, dim], [0, 0, 0, 0]).png().toBuffer();
  const back = `${O}out/${id}${id === "16" ? "-plain" : ""}/ground.png`, full = await stack(await sharp(`${O}out/${id}/bg.jpg`).resize(W * 2, H * 2).png().toBuffer(), [back, `${O}out/${id}/cover.png`]), all = await stack(full, [soft]);
  // 手机上正文压在天空和雪地上：14 压暗银河与雪地，13 把雪村提亮些，保证文字对比度
  const veil = { 13: ["#fff6f4", [0.58, 0], [0.74, 0.3], [1, 0.26]], 14: ["#17224a", [0.5, 0.55], [0.76, 0.56], [1, 0.42]] }[id];
  const upright = veil ? await stack(full, [Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}"><linearGradient id="a" x1="0" y1="0" x2="0" y2="1">${veil.slice(1).map(([at, a]) => `<stop offset="${at}" stop-color="${veil[0]}" stop-opacity="${a}"/>`).join("")}</linearGradient><rect width="100%" height="100%" fill="url(#a)"/></svg>`)]) : full;
  const options = { ...WEBP, quality: 84 };
  await Promise.all([sharp(all).resize(1920, 1092).webp(options).toFile(`${OUT}${name}.webp`), sharp(upright).extract({ left: 940, top: 0, width: 1000, height: H * 2 }).resize(610).webp({ ...options, quality: 78 }).toFile(`${OUT}${name}-tall.webp`)]);
  done(name); done(`${name}-tall`); return full;
}));

// 静态的枝条：左侧、居民上方那根（手机也用）、右下。上下两半从同一张里分开，叠起来还是原样
await Promise.all(LOOKS.map(async ([, mode, , , art]) => {
  const box = [1050, 60, 390, 460], fade = (w, h, body) => mask(w * 2, h * 2, `<linearGradient id="a" x1="0" y1="0" x2="0" y2="1">${body}</linearGradient><rect width="100%" height="100%" fill="url(#a)"/>`), stop = (o, a) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`;
  const upper = await sharp(await cut(`${art}-right.png`, box)).composite([fade(390, 460, stop(0.93, 1) + stop(1, 0))]).png().toBuffer(), lower = await sharp(await cut(`${art}-right.png`, [1040, 0, 400, 819])).composite([fade(400, 819, stop(0.5956, 0) + stop(0.6349, 1))]).png().toBuffer(), left = await cut(`${art}-left.png`, [0, 0, 400, 819]);
  const save = (name, input, width, quality) => sharp(input).resize(width).webp({ ...WEBP, quality, alphaQuality: 80 }).toFile(`${OUT}${name}.webp`).then(() => done(name));
  await Promise.all([save(`still-${mode}-left`, left, 600, 72), save(`still-${mode}-branch`, upper, 680, 74), save(`still-${mode}-right`, lower, 560, 72)]);
}));
await sharp(`${O}out/15/weather.png`).resize(W).webp({ quality: 60, alphaQuality: 60, effort: 6 }).toFile(`${OUT}still-snow.webp`); done("still-snow");

// ---- 居民：一张图里排开身体、眼皮、影子和脚前的雪。位置打印出来，写在 painted/rabbit.ts、ears.ts、gazer 用的 winter.ts 里
const board = async (name, items, quality = 86) => {
  let x = 0, h = 0; const placed = []; for (const input of items) { const m = await sharp(input).metadata(); placed.push({ input, left: x, top: 0, at: [x, 0, m.width, m.height] }); x += m.width + 4; h = Math.max(h, m.height); }
  await sharp(await stack(await empty(x - 4, h), placed.map(({ input, left, top }) => ({ input, left, top })))).webp({ ...WEBP, quality, alphaQuality: 90 }).toFile(`${OUT}${name}.webp`); done(name); console.log(`  ${x - 4}×${h}`, JSON.stringify(placed.map((p) => p.at)));
};
const body = (id, box) => cut(`${O}out/${id}/resident.png`, box);
// 脚前的雪从远景里原样取一块，边缘羽化，盖回去看不出接缝
const heap = async (i, [x, y, w, h], shape) => sharp(await cut(skies[i], [x, y, w, h])).ensureAlpha().composite([mask(w * 2, h * 2, shape)]).png().toBuffer();
const shade = async (id, box) => cut(`${O}out/${id}/shade.png`, box);
const RABBIT = [890, 658, 140, 111], look = await body("13", RABBIT), k = 280 / 785;
const fur = (await sharp(look).extract({ left: Math.round(75 * k), top: Math.round(385 * k), width: 12, height: 8 }).removeAlpha().resize(1, 1).raw().toBuffer()).toString("hex");
const lid = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="50" height="46" viewBox="82 282 90 82.8"><defs><filter id="b"><feGaussianBlur stdDeviation="2.5"/></filter></defs><ellipse cx="127" cy="321" rx="36" ry="31" fill="#${fur}" filter="url(#b)"/><path d="M98 326Q127 350 155 316" fill="none" stroke="#5b4a55" stroke-width="5" stroke-linecap="round"/><path d="M98 326l-7 4M153 318l9 -3" stroke="#5b4a55" stroke-width="3" stroke-linecap="round"/></svg>`);
await Promise.all([
  board("rabbit", [look, await sharp(lid).png().toBuffer(), await shade("13", [780, 743, 246, 52]), await heap(0, [886, 762, 148, 22], `<ellipse cx="148" cy="24" rx="112" ry="4" fill="#fff" filter="url(#f)"/>`)]),
  board("gazer-snow", [await heap(1, [880, 754, 170, 32], `<ellipse cx="170" cy="40" rx="124" ry="9" fill="#fff" filter="url(#f)"/>`), await shade("14", [840, 740, 240, 50])]),
  board("ears", [await body("15", [896, 664, 124, 115]), await heap(2, [858, 744, 204, 75], `<rect x="44" y="12" width="320" height="200" fill="#fff" filter="url(#f)"/>`), await heap(2, [858, 744, 204, 75], `<ellipse cx="204" cy="48" rx="112" ry="18" fill="#fff" filter="url(#f)"/>`)]), // 后一块给手机：那里的雪坡不在这个位置，只留一小堆
]);
// 14 的小影子与夏季 08 是同一张原画，图集的格子完全一样，只按设计稿调暗；眼睛不调
const summer = at("src/assets/season/summer/shadow-thunder.webp"), size = await sharp(summer).metadata();
const dim = await sharp(summer).ensureAlpha().linear([0.96, 0.98, 1.08, 1], [0, 0, 0, 0]).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}"><rect width="303" height="100%" fill="#fff"/></svg>`), blend: "dest-in" }]).png().toBuffer(), eyes = await sharp(summer).extract({ left: 303, top: 0, width: size.width - 303, height: size.height }).png().toBuffer();
await sharp(await stack(await empty(size.width, size.height), [dim, { input: eyes, left: 303, top: 0 }])).webp({ ...WEBP, quality: 88, alphaQuality: 90 }).toFile(`${OUT}gazer.webp`); done("gazer");
// 静态图里的居民：连影子和雪一起，200×179
for (const id of ["13", "14", "15"]) { const box = id === "13" ? [780, 640, 280, 179] : [860, 640, 200, 179]; await sharp(await stack(await shade(id, box), [await cut(`${O}out/${id}/resident.png`, box), await heap(LOOKS.findIndex(([n]) => n === id), box, id === "15" ? `<rect x="50" y="230" width="300" height="200" fill="#fff" filter="url(#f)"/>` : `<ellipse cx="${id === "13" ? 360 : 200}" cy="268" rx="112" ry="4" fill="#fff" filter="url(#f)"/>`)])).webp({ ...WEBP, quality: 80, alphaQuality: 85 }).toFile(`${OUT}still-resident-${id}.webp`); done(`still-resident-${id}`); }
