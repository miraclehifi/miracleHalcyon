// 季节画面的公共工具：读写图层、昼夜 / 阴晴调色、暖光、雨雪星月。单位都是页面像素（1440×819），图层按 2 倍输出
import { createRequire } from "node:module"; import path from "node:path"; import { fileURLToPath } from "node:url";
const r0 = createRequire(import.meta.url); export const sharp = r0("sharp");
export const D = fileURLToPath(new URL("../../../specs/ui/images/season/", import.meta.url)).replaceAll("\\", "/"), HERE = path.dirname(fileURLToPath(import.meta.url)) + "/";
export const W = 1440, H = 819, W2 = 2880, H2 = 1638;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s) => { let q = (s * 7919 + 13) % 2147483647; return () => ((q = (q * 16807) % 2147483647) / 2147483647); };
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lumOf = (r, g, b) => (r * .3 + g * .59 + b * .11) / 255;
// 色阶映射：stops = [[亮度, "#色"], ...]
export const ramp = (stops) => { const S = stops.map(([l, c]) => [l, hex(c)]), T = new Float32Array(768); for (let i = 0; i < 256; i++) { const l = i / 255; let k = 0; while (k < S.length - 2 && l > S[k + 1][0]) k++; const t = clamp((l - S[k][0]) / (S[k + 1][0] - S[k][0])); for (let c = 0; c < 3; c++) T[i * 3 + c] = lerp(S[k][1][c], S[k + 1][1][c], t); } return T; };

export async function load(file, w = W2, h = H2) { const { data } = await sharp(file).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8ClampedArray(data), w, h }; }
export const toSharp = (im) => sharp(Buffer.from(im.data.buffer, im.data.byteOffset, im.data.byteLength), { raw: { width: im.w, height: im.h, channels: 4 } });
export const toPng = (im) => toSharp(im).png().toBuffer();
// fn(r,g,b,a,x,y) 用页面坐标，返回 [r,g,b,a?]
export function each(im, fn) { const { data: d, w, h } = im, kx = W / w, ky = H / h; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { if (!d[i + 3]) continue; const o = fn(d[i], d[i + 1], d[i + 2], d[i + 3], x * kx, y * ky); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; if (o[3] !== undefined) d[i + 3] = o[3]; } return im; }

// ---- 暖光：中心最亮，约 170px 外淡完
export const lampAt = (L) => (x, y) => (L ? L.k * Math.pow(1 - smooth(0, L.r ?? 230, Math.hypot(x - L.x, y - L.y)), 1.35) : 0);
// 枝叶转夜：底色映射到夜色，留一点原来的色相；灯照到的地方回到原色并偏暖
export function nightLeaf(im, { stops, keep = .3, dim = .42, lamp, flash, warm = [1.02, .87, .66] }) {
  const T = ramp(stops), at = lampAt(lamp);
  return each(im, (r, g, b, a, x, y) => {
    const l = lumOf(r, g, b), i = Math.round(l * 255) * 3, w = clamp(at(x, y) * 1.15); let R = lerp(T[i], r * dim, keep), G = lerp(T[i + 1], g * dim, keep), B = lerp(T[i + 2], b * dim * 1.12, keep);
    const nv = (1 - smooth(52, 92, y)) * (x > 1080 || x < 220 ? 1 : 0) * .34; R *= 1 - nv; G *= 1 - nv; B *= 1 - nv; if (flash) { const f = flash(x, y); R = lerp(R, R * .55, f); G = lerp(G, G * .6, f); B = lerp(B, B * .72, f); }
    return [lerp(R, Math.min(255, r * warm[0] + 6), w), lerp(G, Math.min(255, g * warm[1] + 2), w), lerp(B, Math.min(255, b * warm[2]), w)];
  });
}
// 阴天的枝叶：略灰、略暗、偏冷
export const dullLeaf = (im, { sat = .82, bri = .95, tint = [0, 0, 0] } = {}) => each(im, (r, g, b) => { const l = lumOf(r, g, b) * 255; return [lerp(l, r, sat) * bri + tint[0], lerp(l, g, sat) * bri + tint[1], lerp(l, b, sat) * bri + tint[2]]; });

// ---- 天空与远景（1440×819）
let cloudCache; export async function clouds() { if (cloudCache) return cloudCache; // 借雪夜远景里画好的云，去掉雪点
  const b = await sharp(D + "raw/winter-bg.png").resize(W, H, { fit: "fill" }).median(21).blur(1.6).ensureAlpha().raw().toBuffer(); const L = new Float32Array(W * H); let lo = 1, hi = 0; for (let i = 0; i < W * H; i++) { L[i] = lumOf(b[i * 4], b[i * 4 + 1], b[i * 4 + 2]); if (i < W * 520) { lo = Math.min(lo, L[i]); hi = Math.max(hi, L[i]); } } for (let i = 0; i < W * H; i++) L[i] = clamp((L[i] - lo) / (hi - lo)); return (cloudCache = L); }
// base 远景 → 按亮度映射；cloud = 云的强度（0–1），云色阶 cloudStops；horizon 以下保留远景
export async function sky(base, { stops, keep = 0, range = [0, 1], cloud = 0, cloudStops, horizon = [470, 610], mirror = false, vignette }) {
  const im = await load(D + base, W, H), T = ramp(stops), C = cloud ? await clouds() : null, CT = cloud ? ramp(cloudStops) : null;
  return each(im, (r, g, b, a, x, y) => {
    const l = clamp((lumOf(r, g, b) - range[0]) / (range[1] - range[0])), i = Math.round(l * 255) * 3; let R = lerp(T[i], r, keep), G = lerp(T[i + 1], g, keep), B = lerp(T[i + 2], b, keep);
    if (C) { const xx = Math.min(W - 1, mirror ? W - 1 - (x | 0) : x | 0), c = C[Math.min(H - 1, y * .92 | 0) * W + xx], j = Math.round(c * 255) * 3, k = cloud * (1 - smooth(horizon[0], horizon[1], y)); R = lerp(R, CT[j], k); G = lerp(G, CT[j + 1], k); B = lerp(B, CT[j + 2], k); }
    if (vignette) { const v = vignette(x, y); R *= v; G *= v; B *= v; } const n = ((x * 12.9898 + y * 78.233) * 43758.5453 % 1) * 1.6 - .8; return [R + n, G + n, B + n];
  });
}

// ---- 画 SVG 图层
export const svg = (body, defs = "", w = W2, h = H2) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}"><defs>${[1, 2, 3, 5, 8, 14, 24, 40].map((v) => `<filter id="b${v}" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="${v / 2}"/></filter>`).join("")}${defs}</defs>${body}</svg>`);
export const draw = (body, defs) => sharp(svg(body, defs)).png().toBuffer();
const n1 = (v) => Math.round(v * 10) / 10;
// 文字区：简介四周淡到 15% 以下
export const textFade = (x, y) => { const dx = Math.max(400 - x, x - 1044, 0), dy = Math.max(160 - y, y - 524, 0); return lerp(.14, 1, smooth(0, 46, Math.hypot(dx, dy))); };
export const inNav = (x, y) => y < 62 && (x < 205 || x > 1125), inSwitch = (x, y) => x > 660 && x < 780 && y > 742 && y < 786;

// 雨丝：一笔两头尖；light(x,y) 决定亮度
export function rain({ n, seed, len, w, slant = .2, color, alpha, light = () => 1, warm }) { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { const x = r() * (W + 80) - 40, y = r() * (H + 40) - 40, z = r(), L = lerp(len[0], len[1], z), q = lerp(w[0], w[1], z), x2 = x - L * slant, y2 = y + L, k = light(x, y + L / 2), a = lerp(alpha[0], alpha[1], z) * textFade(x, y + L / 2) * k * (inNav(x, y) || inSwitch(x, y + L / 2) ? .3 : 1); if (a < .02) continue; s += `<path d="M${n1(x)} ${n1(y)}L${n1(x2 + q / 2)} ${n1(y2 - q)}Q${n1(x2)} ${n1(y2 + q)} ${n1(x2 - q / 2)} ${n1(y2 - q)}Z" fill="${warm && warm(x, y + L / 2) > .3 ? "#ffdca6" : color}" opacity="${a.toFixed(2)}"/>`; } return s; }
// 涟漪：近大远小的扁椭圆，亮边在上、暗边在下，断开
export function ripples({ n, seed, y0 = 730, y1 = 810, x0 = 20, x1 = 1420, light = "#ffffff", dark = "#7f93a6", alpha = .7, at = () => 1, avoid = () => false }) { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()), t = r(), y = lerp(y0, y1, t), R = lerp(9, 26, t) * (.7 + r() * .6), k = at(x, y); if (inSwitch(x, y) || avoid(x, y)) continue; for (let j = 0; j < 1 + (r() < .55 ? 1 : 0); j++) { const q = R * (1 - j * .45), v = q * .27, a = alpha * k * (1 - j * .25); if (a < .03) continue; s += `<path d="M${n1(x - q)} ${n1(y)}A${n1(q)} ${n1(v)} 0 0 1 ${n1(x + q * .9)} ${n1(y - v * .42)}" fill="none" stroke="${light}" stroke-width="${n1(.5 + t * .45)}" stroke-linecap="round" opacity="${a.toFixed(2)}"/><path d="M${n1(x + q)} ${n1(y + v * .2)}A${n1(q)} ${n1(v)} 0 0 1 ${n1(x - q * .8)} ${n1(y + v * .6)}" fill="none" stroke="${dark}" stroke-width="${n1(.4 + t * .35)}" stroke-linecap="round" opacity="${(a * .45).toFixed(2)}"/>`; } } return s; }
// 水洼：不规则的扁水面，映着天光
export function puddles(list, { top, bottom, edge, alpha = .8, seed = 3 }) { const r = rng(seed); let s = "", id = 0; for (const [x, y, rx, ry] of list) { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, k = .8 + r() * .36; p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * (.8 + r() * .35)]); } const d = p.map((q, i) => { const b = p[(i + 1) % 14]; return `${i ? "Q" : "M" + n1((p[13][0] + q[0]) / 2) + " " + n1((p[13][1] + q[1]) / 2) + "Q"}${n1(q[0])} ${n1(q[1])} ${n1((q[0] + b[0]) / 2)} ${n1((q[1] + b[1]) / 2)}`; }).join("") + "Z", g = "pd" + id++; s += `<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><path d="${d}" fill="url(#${g})" opacity="${alpha}" filter="url(#b5)"/><path d="${d}" fill="none" stroke="${edge}" stroke-width="2.4" opacity="${alpha * .3}" filter="url(#b3)"/>`; } return s; }
// 地上的水花
export function splashes({ n, seed, y0 = 735, y1 = 812, color = "#ffffff", alpha = .75, at = () => 1 }) { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { const x = r() * W, t = r(), y = lerp(y0, y1, t), k = lerp(.45, .95, t), a = alpha * at(x, y) * (.5 + r() * .5); if (inSwitch(x, y) || a < .04) continue; let g = `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1((6 + r() * 5) * k)}" ry="${n1(1.7 * k)}" fill="${color}" opacity=".5" filter="url(#b1)"/>`; const m = 3 + (r() * 4 | 0); for (let q = 0; q < m; q++) { const dx = (r() - .5) * 15 * k, h = (2.5 + r() * 9) * k * (1 - Math.abs(dx) / (15 * k)), R = (.45 + r() * .75) * k; g += `<ellipse cx="${n1(x + dx)}" cy="${n1(y - h)}" rx="${R.toFixed(2)}" ry="${(R * 1.35).toFixed(2)}" fill="${color}"/>`; if (r() < .45) g += `<path d="M${n1(x + dx * .45)} ${n1(y - 1)}Q${n1(x + dx * .7)} ${n1(y - h * .6)} ${n1(x + dx * .9)} ${n1(y - h * .85)}" stroke="${color}" stroke-width="${n1(.7 * k)}" fill="none" stroke-linecap="round" opacity=".6"/>`; } s += `<g opacity="${a.toFixed(2)}">${g}</g>`; } return s; }
// 星星：大小、亮度不一，少数带十字光
export function stars({ n, seed, yMax = 560, big = .05, alpha = 1, avoid = () => false }) { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { const x = r() * W, y = Math.pow(r(), 1.25) * yMax, z = Math.pow(r(), 3), R = lerp(.4, 1.35, z), c = ["#ffffff", "#dfe9ff", "#fff1d8", "#cfdcff"][r() * 4 | 0], a = clamp(lerp(.3, .75, r()) + z * .7) * alpha * (1 - smooth(yMax * .72, yMax, y)) * textFade(x, y); if (a < .03 || inNav(x, y) || avoid(x, y)) continue; s += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${R.toFixed(2)}" fill="${c}" opacity="${a.toFixed(2)}"/>`; if (r() < big && a > .4) { const q = 5 + r() * 5; s += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(q * .7)}" fill="${c}" opacity="${(a * .35).toFixed(2)}" filter="url(#b5)"/><path d="M${n1(x - q)} ${n1(y)}L${n1(x)} ${n1(y - .7)}L${n1(x + q)} ${n1(y)}L${n1(x)} ${n1(y + .7)}ZM${n1(x)} ${n1(y - q)}L${n1(x + .7)} ${n1(y)}L${n1(x)} ${n1(y + q)}L${n1(x - .7)} ${n1(y)}Z" fill="${c}" opacity="${(a * .8).toFixed(2)}"/>`; } } return s; }
// 雪花：软边圆点，三层远近
export function snow({ n, seed, r: [r0, r1], alpha, color = "#fff", blur = 0, at = () => 1 }) { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, a = alpha * (.6 + r() * .4) * textFade(x, y) * at(x, y) * (inNav(x, y) || inSwitch(x, y) ? .25 : 1); if (a < .03) continue; const R = lerp(r0, r1, r()); s += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${R.toFixed(2)}" ry="${(R * (.86 + r() * .2)).toFixed(2)}" fill="${color}" opacity="${a.toFixed(2)}"/>`; } return blur ? `<g filter="url(#b${blur})">${s}</g>` : s; }
// 灯光本身：一团暖色柔光
export const glow = (L) => (L ? { defs: `<radialGradient id="lamp" gradientUnits="userSpaceOnUse" cx="${L.x}" cy="${L.y}" r="190"><stop offset="0" stop-color="#ffdb8c" stop-opacity="${.5 * L.k}"/><stop offset=".3" stop-color="#f4c066" stop-opacity="${.32 * L.k}"/><stop offset=".65" stop-color="#d79b4e" stop-opacity="${.11 * L.k}"/><stop offset="1" stop-color="#c98a45" stop-opacity="0"/></radialGradient>`, body: `<circle cx="${L.x}" cy="${L.y}" r="190" fill="url(#lamp)"/>` } : { defs: "", body: "" });
export const cursor = (x, y) => `<path transform="translate(${x - 4} ${y - 2}) scale(1.12)" d="M0 0L0 15.5L3.7 12.2L6.2 17.6L8.7 16.5L6.3 11.3L11.2 10.9Z" fill="#fff" stroke="#2a3040" stroke-width="1"/>`;

// 放一张小图（居民、落叶）。page 坐标；o: rot, flip, op, night（夜色）, lampK
export async function sprite(file, x, y, w, o = {}) {
  let b = sharp(file.includes("/") ? file : D + file).ensureAlpha(); if (o.flip) b = b.flop(); let buf = await b.png().toBuffer(); const m = await sharp(buf).metadata(), h = w * m.height / m.width; buf = await sharp(buf).resize(Math.max(1, Math.round(w * 2)), Math.max(1, Math.round(h * 2)), { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  if (o.rot) buf = await sharp(buf).rotate(o.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(); const M = await sharp(buf).metadata(); let left = Math.round((x + w / 2) * 2 - M.width / 2), top = Math.round((y + h / 2) * 2 - M.height / 2);
  if (o.deep) { const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < data.length; i += 4) { const m = Math.max(data[i], data[i + 1], data[i + 2]), k = lerp(o.deep, 1, smooth(105, 185, m)); data[i] *= k; data[i + 1] *= k; data[i + 2] *= lerp(k, 1, .12); } buf = await sharp(data, { raw: { width: M.width, height: M.height, channels: 4 } }).png().toBuffer(); }
  if (o.tone || o.op !== undefined) { const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true }), [a, g, c] = o.tone ?? [1, 1, 1], q = o.op ?? 1; for (let i = 0; i < data.length; i += 4) { data[i] = Math.min(255, data[i] * a); data[i + 1] = Math.min(255, data[i + 1] * g); data[i + 2] = Math.min(255, data[i + 2] * c); data[i + 3] *= q; } buf = await sharp(data, { raw: { width: M.width, height: M.height, channels: 4 } }).png().toBuffer(); }
  const cl = Math.max(0, -left), ct = Math.max(0, -top), cw = Math.min(M.width - cl, W2 - Math.max(0, left)), ch = Math.min(M.height - ct, H2 - Math.max(0, top)); if (cw <= 0 || ch <= 0) return null; if (cl || ct || cw < M.width || ch < M.height) buf = await sharp(buf).extract({ left: cl, top: ct, width: cw, height: ch }).png().toBuffer(); return { input: buf, left: Math.max(0, left), top: Math.max(0, top) };
}
export const EMPTY = { create: { width: W2, height: H2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } };
export const merge = (list) => sharp(EMPTY).composite(list.filter(Boolean).map((l) => (Buffer.isBuffer(l) ? { input: l, left: 0, top: 0 } : l))).png().toBuffer();
// 影子只落在某一层上
export async function shadeOn(layer, d, { color = "#1a1838", op = .5 } = {}) { return sharp(await sharp(svg(`<path d="${d}" fill="${color}" opacity="${op}" filter="url(#b5)"/>`)).png().toBuffer()).composite([{ input: layer, blend: "dest-in" }]).png().toBuffer(); }
