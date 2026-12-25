// 雨天挂水珠的位置（03、04）：node beads.mjs → painted/blossom-beads.json。先跑 atlas.mjs。
// 每个点是枝干或某朵花最低的一处，且正下方没有别的花挡着：[稿 x, 稿 y, 长在哪]，"长在哪"为负是枝干（-1 是第一根），否则是第几朵
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sharp } from "./render.mjs";
const at = (path) => fileURLToPath(new URL(`../../../src/${path}`, import.meta.url));
const data = JSON.parse(readFileSync(at("components/reader/scene/painted/blossom-data.json")));
const { data: px, info } = await sharp(at("assets/season/spring/blossom.webp")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const solid = (x, y) => x >= 0 && y >= 0 && x < info.width && y < info.height && px[(Math.round(y) * info.width + Math.round(x)) * 4 + 3] > 150;
// 稿上某点是不是落在这朵花里
const inside = ([ax, ay, w, h, cx, cy, rot, scale], x, y) => { const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / scale + w / 2, v = (-dx * s + dy * c) / scale + h / 2; return u >= 0 && v >= 0 && u < w && v < h && solid(ax + u, ay + v); };
const lowest = (on, x, from, to) => { for (let y = to; y > from; y -= 0.5) if (on(x, y)) return y; return null; };
const out = {};
for (const [name, { limbs, limbWood, tops }] of Object.entries(data).filter(([, v]) => v.tops)) {
  const spots = [];
  limbs.forEach((points, i) => {
    const [ax, ay, ox, oy, k] = limbWood[i], on = (x, y) => solid(ax + (x - ox) * k, ay + (y - oy) * k);
    for (const u of [0.16, 0.3, 0.44, 0.58, 0.72, 0.86]) { const [x, y0] = points[Math.round(u * (points.length - 1))], y = lowest(on, x, y0 - 12, y0 + 22); if (y) spots.push([x, y, -1 - i]); }
  });
  tops.forEach((top, i) => {
    const [, , w, h, cx, cy, , scale] = top.at, r = (Math.hypot(w, h) * scale) / 2; let best = null;
    for (let x = cx - r; x <= cx + r; x += 1) { const y = lowest((a, b) => inside(top.at, a, b), x, cy, cy + r); if (y && (!best || y > best[1])) best = [x, y, i]; }
    if (best) spots.push(best);
  });
  const clear = spots.filter(([x, y, on]) => x > 6 && x < 1434 && !tops.some((top, i) => i !== on && [3, 7, 11].some((d) => inside(top.at, x, y + d))));
  // 隔开一些，不挤在一处
  const kept = []; for (const s of clear) if (kept.every(([x, y]) => Math.hypot(x - s[0], y - s[1]) > 30)) kept.push(s);
  out[name] = kept.map(([x, y, on]) => [+x.toFixed(1), +y.toFixed(1), on]);
  console.log(name, spots.length, clear.length, kept.length);
}
writeFileSync(at("components/reader/scene/painted/blossom-beads.json"), JSON.stringify(out) + "\n");
