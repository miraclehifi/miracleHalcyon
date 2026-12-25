// 01 的麻雀：node sparrow.mjs → src/assets/season/spring/sparrow.webp。没有单独的飞行图，由站姿图拆出来：
// 站姿 | 飞行的身体（翅膀处补成背羽、腿收起）| 展开的翅膀 | 闭眼 | 枝上的影子。各块的位置写在 painted/sparrow.ts
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sharp } from "./render.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const ART = at("specs/ui/images/season/"), W = 782, H = 688, S = 320 / W;
const raw = async (input) => new Uint8ClampedArray(await sharp(input).ensureAlpha().raw().toBuffer());
const mask = async (body, blur = 0) => { const s = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`)); const d = await raw(blur ? await s.blur(blur).png().toBuffer() : await s.png().toBuffer()); return Float32Array.from({ length: W * H }, (_, i) => d[i * 4 + 3] / 255); };
const png = (d) => sharp(Buffer.from(d.buffer), { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();

const stand = await raw(`${ART}sparrow-full.png`);
for (let i = 0; i < W * H; i++) stand[i * 4 + 3] = Math.max(0, stand[i * 4 + 3] - 90) * (255 / 165); // 收掉去底留下的白边

// 翅膀：肩 → 覆羽 → 飞羽尖 → 下缘
const WING = "M262 246C292 226 340 222 392 232C440 212 470 204 492 214C536 262 566 306 584 340C604 360 622 376 626 390C600 402 560 398 520 396C470 392 420 386 384 374C346 360 322 344 304 318C286 296 272 272 262 246Z";
const wingMask = await mask(`<path d="${WING}"/>`, 1.2);
const wing = stand.slice();
for (let i = 0; i < W * H; i++) wing[i * 4 + 3] *= wingMask[i];

// 身体：翅膀处由四周颜色向内填，再补几笔羽毛
const hole = await mask(`<path d="${WING}" stroke="#000" stroke-width="16"/>`);
const legs = await mask(`<path d="M60 581H300V688H100ZM290 584L345 578L385 563L418 545L440 688H290Z"/>`, 1.5);
const body = stand.slice();
const known = new Float32Array(W * H), color = [0, 1, 2].map((c) => Float32Array.from({ length: W * H }, (_, i) => stand[i * 4 + c]));
for (let i = 0; i < W * H; i++) known[i] = hole[i] > 0.02 || stand[i * 4 + 3] < 200 ? 0 : 1;
const todo = [...known.keys()].filter((i) => hole[i] > 0.02);
const solid = new Set(todo.filter((i) => stand[i * 4 + 3] > 20));
const start = new Map();
for (const i of solid) { // 先取左右、上下最近的已知颜色按距离混合
  const sum = [0, 0, 0]; let total = 0;
  for (const step of [1, -1, W, -W, W + 1, -W - 1, W - 1, 1 - W]) { let j = i, n = 0; while (n < 420 && j >= 0 && j < W * H && !known[j]) { j += step; n++; } if (n < 420 && j >= 0 && j < W * H) { const k = 1 / n ** 1.6; total += k; for (let c = 0; c < 3; c++) sum[c] += color[c][j] * k; } }
  start.set(i, sum.map((v) => v / (total || 1)));
}
for (const [i, v] of start) for (let c = 0; c < 3; c++) color[c][i] = v[c];
for (let pass = 0; pass < 160; pass++) for (const i of solid) for (let c = 0; c < 3; c++) { const near = [i - 1, i + 1, i - W, i + W].filter((j) => known[j] || solid.has(j)); color[c][i] = near.reduce((s, j) => s + color[c][j], 0) / (near.length || 1); }
for (const i of solid) for (let c = 0; c < 3; c++) body[i * 4 + c] = color[c][i];
for (let i = 0; i < W * H; i++) body[i * 4 + 3] *= 1 - legs[i];
let q = 5; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
const strokes = Array.from({ length: 46 }, () => { const x = 300 + rnd() * 270, y = 236 + rnd() * 140, l = 12 + rnd() * 16; return `<path d="M${x} ${y}q${l * 0.6} ${l * 0.05} ${l} ${l * 0.5}" fill="none" stroke="${y < 300 ? "#7c5238" : "#b98a62"}" stroke-width="2.4" stroke-linecap="round" opacity="${0.25 + rnd() * 0.3}"/>`; }).join("");
const bodyPng = await sharp(await png(body)).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${strokes}</svg>`), blend: "atop" }]).png().toBuffer();

// 闭眼：盖住眼睛的一小块，眼皮是脸上的褐色，下缘一道弯线
const LID = [100, 108, 104, 100];
const lid = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LID[2]}" height="${LID[3]}" viewBox="${LID.join(" ")}"><defs><filter id="f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a4714f"/><stop offset=".55" stop-color="#8d6350"/><stop offset="1" stop-color="#5b4a45"/></linearGradient></defs><ellipse cx="151" cy="157" rx="35" ry="31" fill="url(#g)" filter="url(#f)"/><path d="M122 160Q136 178 154 178Q172 176 181 158" fill="none" stroke="#35231f" stroke-width="5" stroke-linecap="round"/><path d="M127 146Q144 134 166 142" fill="none" stroke="#c08a63" stroke-width="3" stroke-linecap="round" opacity=".6"/></svg>`)).png().toBuffer();

const size = (w, h) => [Math.round(w * S), Math.round(h * S)];
const shrink = (input, [x, y, w, h]) => sharp(input).extract({ left: x, top: y, width: w, height: h }).toBuffer().then((b) => sharp(b).resize(...size(w, h), { fit: "fill", kernel: "lanczos3" }).png().toBuffer());
const WING_AT = [250, 200, 380, 204];
const [sw, sh] = size(W, H);
const shade = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="28"><defs><filter id="f" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="4"/></filter></defs><rect x="16" y="8" width="128" height="12" rx="6" fill="#1a1838" opacity=".55" filter="url(#f)"/></svg>`)).png().toBuffer();
const file = at("src/assets/season/spring/sparrow.webp");
const sheet = await sharp({ create: { width: sw * 2 + 4, height: sh + 4 + size(1, WING_AT[3])[1], channels: 4, background: "#0000" } })
  .composite([
    { input: await shrink(await png(stand), [0, 0, W, H]), left: 0, top: 0 },
    { input: await shrink(bodyPng, [0, 0, W, H]), left: sw + 4, top: 0 },
    { input: await shrink(await png(wing), WING_AT), left: 0, top: sh + 4 },
    { input: await shrink(lid, [0, 0, LID[2], LID[3]]), left: 170, top: sh + 4 },
    { input: shade, left: 230, top: sh + 4 },
  ])
  .png()
  .toBuffer();
await sharp(sheet).webp({ quality: 84, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(file);
await sharp(sheet).flatten({ background: "#cfe0ea" }).toFile("_sparrow.png");
const { width, height } = await sharp(sheet).metadata();
console.log(`${width}×${height}`, `${(statSync(file).size / 1024).toFixed(0)}KB`, { stand: [0, 0, sw, sh], body: [sw + 4, 0, sw, sh], wing: [0, sh + 4, ...size(WING_AT[2], WING_AT[3])], lid: [170, sh + 4, ...size(LID[2], LID[3])], shade: [230, sh + 4, 160, 28] });
