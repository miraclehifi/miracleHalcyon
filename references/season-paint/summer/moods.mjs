// 06 萤火、07 雷雨、08 远雷在 05 之外多用到的素材：node moods.mjs → src/assets/season/summer/*.webp
// 远景（星点、水洼直接画进去）、闪电照亮的云、居民的分片图、静态图用的天气层。枝叶沿用 05 的图集，调色在着色器里做
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sharp } from "./render.mjs";
import { clamp, clouds, lerp, sky, smooth, toSharp } from "../scenes/kit.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const ART = at("specs/ui/images/season/"), OUT = at("src/assets/season/summer/"), W = 1440, H = 819;
const said = (name) => console.log(name, `${(statSync(`${OUT}${name}.webp`).size / 1024).toFixed(0)}KB`);
const webp = async (name, image, options = {}) => { await image.webp({ quality: 88, alphaQuality: 88, effort: 6, smartSubsample: true, ...options }).toFile(`${OUT}${name}.webp`); said(name); };
const layer = (file) => sharp(`${ART}${file}`).resize(W, H).png().toBuffer();

// ---- 远景
const NIGHT = [[0, "#0d1926"], [0.45, "#152637"], [0.8, "#203749"], [1, "#2c485b"]];
await webp("sky-firefly", sharp(`${ART}scene-06-bg.jpg`).composite([{ input: await layer("scene-06-back.png") }]));
await webp("sky-storm", sharp(`${ART}scene-07-bg.jpg`).composite([{ input: await layer("scene-07-back.png") }]));
await webp("sky-thunder", toSharp(await sky("summer-bg.jpg", { stops: NIGHT, range: [0.68, 0.99], keep: 0.02, cloud: 0.85, cloudStops: [[0, "#131f2e"], [0.5, "#1d2d3e"], [1, "#314657"]] })).removeAlpha());
// 闪电：只有右上一角的云被照亮，最亮处不透明度为 1，网页上再乘闪电的亮度（≤ 0.35）
const C = await clouds(), lit = Buffer.alloc(W * H * 4);
for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
  const near = Math.pow(1 - smooth(0, 430, Math.hypot(x - 1330, (y - 300) * 1.15)), 1.2);
  lit[i] = 178; lit[i + 1] = 196; lit[i + 2] = 226;
  lit[i + 3] = 255 * clamp(near * (0.35 + C[Math.min(H - 1, (y * 0.92) | 0) * W + x] * 0.65) * lerp(0.4, 1, smooth(40, 130, y)) * 1.25);
}
await webp("flash", sharp(await sharp(lit, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer()).resize(720), { quality: 60, alphaQuality: 80 });
await webp("still-firefly", sharp(await layer("scene-06-weather.png")), { quality: 70 });
await webp("still-storm", sharp(await layer("scene-07-weather.png")), { quality: 50, alphaQuality: 60 });
await webp("still-thunder", sharp(await layer("scene-08-weather.png")), { quality: 50, alphaQuality: 60 });

// ---- 居民
const svg = (w, h, view, body, defs = "") => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}"><defs>${[2, 4, 6].map((v) => `<filter id="b${v}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${v}"/></filter>`).join("")}${defs}</defs>${body}</svg>`);
const shade = svg(120, 24, "0 0 120 24", `<rect x="12" y="7" width="96" height="10" rx="5" fill="#0a1020" opacity=".6" filter="url(#b4)"/>`);
// 夜里身体压得比夜空深，眼睛和边光不变（与设计稿 sprite 的 deep 相同）
const deepen = (d) => { for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]), k = lerp(0.56, 1, smooth(105, 185, m)); d[i] *= k * 0.94; d[i + 1] *= k * 0.95; d[i + 2] *= lerp(k, 1, 0.12); } return d; };
// 去底留下的白边：边缘几层像素里又亮又没有颜色的收掉
const trim = (d, w, h) => {
  const a = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!a[i]) continue;
    let edge = false; for (let dy = -3; dy <= 3 && !edge; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && a[Y * w + X] < 30) { edge = true; break; } }
    const j = i * 4, high = Math.max(d[j], d[j + 1], d[j + 2]), low = Math.min(d[j], d[j + 1], d[j + 2]);
    if (edge && high > 200 && high - low < 34) d[j + 3] *= 1 - smooth(200, 236, high);
  }
};
// 眼睛拆成三层：眼白、瞳孔、挖了眼洞的身体盖在最上面，瞳孔怎么动都不会画到眼眶外；另有一副合上的眼皮
const SHADOWS = {
  firefly: { w: 482, h: 566, k: 0.62, eyes: [
    { hole: "M146 151C156 149 161 158 160 170C158 188 151 203 140 208C129 212 120 208 120 196C120 180 131 154 146 151Z", pupil: [143, 173, 14.2, 18], gleam: [148, 166, 4.4, 5.2], box: [104, 136, 72, 88], lid: [140, 180, 24, 34, 14] },
    { hole: "M245 171C263 171 277 185 277 204C277 223 263 238 245 238C226 238 212 224 212 205C212 186 227 171 245 171Z", pupil: [236, 195, 20.2, 20.4], gleam: [243.5, 187.5, 5.8, 5.6], box: [198, 157, 94, 95], lid: [245, 204, 37, 38, 0] },
  ] },
  thunder: { w: 558, h: 591, k: 0.54, eyes: [
    { hole: "M196 130C206 130 211 140 209 154C206 178 195 199 181 202C168 205 157 200 157 184C157 162 176 130 196 130Z", pupil: [191, 154, 16.8, 20.4], gleam: [197, 146.5, 4.9, 5.6], box: [140, 112, 88, 106], lid: [183, 167, 29, 42, 18] },
    { hole: "M314 143C340 143 358 163 358 189C358 215 340 233 314 233C288 233 269 215 269 189C269 163 288 143 314 143Z", pupil: [306, 168, 26.2, 24.2], gleam: [315.5, 157.5, 7.2, 6.8], box: [252, 126, 124, 124], lid: [314, 188, 49, 50, 0] },
  ] },
};
for (const [name, { w, h, k, eyes }] of Object.entries(SHADOWS)) {
  const file = `${ART}${name === "firefly" ? "shadow-firefly" : "shadow"}-full.png`, d = Buffer.from(await sharp(file).ensureAlpha().raw().toBuffer());
  trim(d, w, h);
  deepen(d);
  const whole = await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  await webp(`shadow-${name}-still`, sharp(whole).resize(Math.round(w * k)), { quality: 82 });
  const body = await sharp(whole).composite([{ input: svg(w, h, `0 0 ${w} ${h}`, eyes.map(({ hole }) => `<path d="${hole}"/>`).join("")), blend: "dest-out" }]).png().toBuffer();
  const px = (v) => Math.round(v * k), [bw, bh] = [px(w), px(h)], parts = [{ input: await sharp(body).resize(bw, bh, { fit: "fill", kernel: "lanczos3" }).png().toBuffer(), left: 0, top: 0 }], where = { body: [0, 0, bw, bh], eyes: [] };
  let y = 0; const x0 = bw + 4;
  for (const { hole, pupil: [cx, cy, rx, ry], gleam: [gx, gy, gw, gh], box: [bx, by, w2, h2], lid: [lx, ly, lw, lh, tilt] } of eyes) {
    const [ew, eh] = [px(w2), px(h2)], spot = [cx - rx - 3, cy - ry - 3, rx * 2 + 6, ry * 2 + 6], [pw, ph] = [px(spot[2]), px(spot[3])];
    const white = svg(ew, eh, `${bx} ${by} ${w2} ${h2}`, `<path d="${hole}" fill="url(#w)" stroke="url(#w)" stroke-width="5"/><path d="${hole}" fill="none" stroke="#6b4a38" stroke-width="7" opacity=".35" filter="url(#b4)"/>`, `<radialGradient id="w" cx=".55" cy=".62" r=".75"><stop offset="0" stop-color="#fdeec6"/><stop offset=".7" stop-color="#fbe2b6"/><stop offset="1" stop-color="#eecbab"/></radialGradient>`);
    const pupil = svg(pw, ph, spot.join(" "), `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#p)"/><ellipse cx="${gx}" cy="${gy}" rx="${gw}" ry="${gh}" fill="#fffaf0"/>`, `<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1210"/><stop offset=".5" stop-color="#2e1c19"/><stop offset="1" stop-color="#7a4d34"/></linearGradient>`);
    const lid = svg(ew, eh, `${bx} ${by} ${w2} ${h2}`, `<g transform="rotate(${tilt} ${lx} ${ly})"><ellipse cx="${lx}" cy="${ly}" rx="${lw}" ry="${lh}" fill="#292a40" filter="url(#b2)"/><path d="M${lx - lw * 0.78} ${ly + lh * 0.3}Q${lx} ${ly + lh * 0.92} ${lx + lw * 0.78} ${ly + lh * 0.3}" fill="none" stroke="#f0d2a6" stroke-width="4" stroke-linecap="round" opacity=".85"/></g>`);
    const slot = { white: [x0, y, ew, eh], lid: [x0 + ew + 4, y, ew, eh], pupil: [x0, y + eh + 4, pw, ph], box: [bx, by, w2, h2], spot };
    parts.push({ input: white, left: slot.white[0], top: slot.white[1] }, { input: lid, left: slot.lid[0], top: slot.lid[1] }, { input: pupil, left: slot.pupil[0], top: slot.pupil[1] });
    where.eyes.push(slot); y += eh + ph + 8;
  }
  where.shade = [x0, y, 120, 24]; parts.push({ input: shade, left: x0, top: y });
  const size = [x0 + Math.max(124, ...where.eyes.map(({ white }) => white[2] * 2 + 8)), Math.max(bh, y + 24)];
  await webp(`shadow-${name}`, sharp(await sharp({ create: { width: size[0], height: size[1], channels: 4, background: "#0000" } }).composite(parts).png().toBuffer()), { quality: 84 });
  console.log(JSON.stringify({ name, size, ...where }));
}

// 猫尾巴：去掉自带的叶丛，根部由盖在前面的叶子（设计稿的 cover 层）遮住
{
  const FROM = [214, 84, 448, 545], K = 0.62, CLIP = "M.5 .19L.62 .26L.74 .32L.86 .5V.76H1V1H.64V.6L.6 .43L.52 .38L.44 .28Z";
  const [w, h] = [662, 629], cut = await sharp(`${ART}kitten-tail-full.png`).ensureAlpha().composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 1 1" preserveAspectRatio="none"><path d="${CLIP}"/></svg>`), blend: "dest-in" }]).raw().toBuffer();
  trim(cut, w, h);
  const [x, y, cw, ch] = FROM, tail = await sharp(await sharp(cut, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x, top: y, width: cw, height: ch }).png().toBuffer()).resize(Math.round(cw * K), Math.round(ch * K)).png().toBuffer();
  const COVER = [1248, 204, 116, 134], leaves = await sharp(`${ART}scene-07-cover.png`).extract({ left: COVER[0] * 2, top: COVER[1] * 2, width: COVER[2] * 2, height: COVER[3] * 2 }).png().toBuffer();
  const [tw, th] = [Math.round(cw * K), Math.round(ch * K)], size = [tw + 4 + COVER[2] * 2, Math.max(th, COVER[3] * 2 + 28)];
  await webp("kitten-tail", sharp(await sharp({ create: { width: size[0], height: size[1], channels: 4, background: "#0000" } }).composite([{ input: tail, left: 0, top: 0 }, { input: leaves, left: tw + 4, top: 0 }, { input: shade, left: tw + 4, top: COVER[3] * 2 + 4 }]).png().toBuffer()), { quality: 84 });
  await webp("kitten-tail-still", sharp(await sharp({ create: { width: 440, height: 440, channels: 4, background: "#0000" } }).composite([{ input: await sharp(await sharp(`${ART}scene-07-resident.png`).png().toBuffer()).toBuffer(), left: 0, top: 44 }, { input: leaves, left: 32, top: 0 }]).png().toBuffer()), { quality: 82 });
  console.log(JSON.stringify({ size, tail: [0, 0, tw, th], from: FROM, cover: [tw + 4, 0, COVER[2] * 2, COVER[3] * 2], at: COVER, shade: [tw + 4, COVER[3] * 2 + 4, 120, 24] }));
}
