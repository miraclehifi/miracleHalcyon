// 秋季会动的枝叶：node atlas.mjs [maple] [reeds] → src/assets/season/autumn/{名}-{left,right,branch}.webp、{名}-branch-small.webp 与 src/components/reader/scene/painted/autumn/{名}.json
// maple 为 09、10、12 共用的枫枝，reeds 为 11 的芦苇。小枝、苇秆、苇叶拉直了存，网页上沿原来的弧度铺回去；枝干、叶子、芦花照原样存。
// 夜色与灯光由页面上的着色器加。坐标为设计稿像素（1440×819）
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { D2R, HANDS, resetIds } from "./lib.mjs"; import { renderAll, sharp, svgDoc } from "./render.mjs";
import { LEFT, RIGHT } from "./branches.mjs"; import { boughs, K, loose, looseRot, parts, SIZE } from "./paint.mjs"; import * as R from "./reeds.mjs"; import { rng } from "./lib.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const OUT = at("src/assets/season/autumn/"), DATA = at("src/components/reader/scene/painted/autumn/");
mkdirSync(OUT, { recursive: true }); mkdirSync(DATA, { recursive: true });
const WIDTH = 1280, PAD = 3, LIMB_HALF = 15; // 枝干带子的半宽，与 foliage.ts 一致
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
const nearest = ([x, y], pts) => {
  let best = { d: 1e9, u: 0 };
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], ex = pts[i + 1][0] - ax, ey = pts[i + 1][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), d = Math.hypot(x - ax - ex * t, y - ay - ey * t); if (d < best.d) best = { d, u: (i + t) / (pts.length - 1) }; }
  return best;
};
const lengths = (C) => { const s = [0]; for (let i = 1; i < C.length; i++) s.push(s[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1])); return s; };
// 等距取 n+1 个点；两头各往外延一点
const even = (C, n, before = 0, after = 0) => { const s = lengths(C), long = s.at(-1); return Array.from({ length: n + 1 }, (_, k) => { const want = -before + ((long + before + after) * k) / n; let i = 1; while (i < s.length - 1 && s[i] < want) i++; const t = (want - s[i - 1]) / (s[i] - s[i - 1]); return [0, 1].map((j) => r1(C[i - 1][j] + (C[i][j] - C[i - 1][j]) * t)); }); };

// 一块画布上的零件。scale：每个稿像素合多少图集像素
function sheetOf(scale) {
  const cells = [], cell = (w, h, body, extra) => cells.push({ w: Math.ceil(w * scale), h: Math.ceil(h * scale), body, ...extra }) - 1;
  return {
    cells,
    flat: (x0, y0, x1, y1, body, unit, extra = {}) => cell(x1 - x0, y1 - y0, `<g transform="scale(${scale}) translate(${-x0} ${-y0}) scale(${1 / unit})">${body}</g>`, { x: x0, y: y0, ...extra }),
    // 拉直：沿原来的大方向画成一条直线（光照的一侧不变），再转成根在上
    strip(C, draw, half, unit, before, after) {
      const s = lengths(C), [dx, dy] = [C.at(-1)[0] - C[0][0], C.at(-1)[1] - C[0][1]], l = Math.hypot(dx, dy), [ax, ay] = [dx / l, dy / l];
      return cell(half * 2, s.at(-1) + before + after, `<g transform="scale(${scale}) translate(${half} ${before}) rotate(${Math.atan2(ax, ay) / D2R}) scale(${1 / unit})">${draw(s.map((v) => [ax * v, ay * v]), Math.atan2(ay, ax))}</g>`, { whole: true });
    },
  };
}
const pack = (list, width) => { let x = 0, y = 0, row = 0; for (const c of [...list].sort((a, b) => b.h - a.h)) { if (x + c.w > width) { x = 0; y += row + PAD; row = 0; } c.x0 = x; c.y0 = y; x += c.w + PAD; row = Math.max(row, c.h); } return y + row; };

async function save(name, plans, { scale, small, quality, defs = "" }) {
  const data = {}, notes = [];
  for (const { part, sheet, limbs, twigs, tops, beads = 0 } of plans) {
    const { cells } = sheet, wide = 2048, tall = pack(cells, wide);
    const [png] = await renderAll([{ w: wide, h: tall, svg: svgDoc(wide, tall, `0 0 ${wide} ${tall}`, `<defs>${defs}</defs>${cells.map((c) => `<svg x="${c.x0}" y="${c.y0}" width="${c.w}" height="${c.h}" overflow="hidden">${c.body}</svg>`).join("")}`) }]);
    const raw = await sharp(png).ensureAlpha().raw().toBuffer();
    for (const c of cells) { // 裁掉空边
      let [x0, y0, x1, y1] = [0, 0, c.w, c.h];
      if (!c.whole) {
        [x0, y0, x1, y1] = [c.w, c.h, 0, 0];
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (raw[((c.y0 + y) * wide + c.x0 + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); if (y < y0) y0 = y; if (y + 1 > y1) { y1 = y + 1; c.foot = x; } }
        if (x1 <= x0) throw new Error("空的小图");
        c.foot = [c.x + c.foot / scale, c.y + y1 / scale]; c.x += x0 / scale; c.y += y0 / scale;
      }
      c.cut = { left: c.x0 + x0, top: c.y0 + y0, width: x1 - x0, height: y1 - y0 }; c.w = x1 - x0; c.h = y1 - y0;
    }
    const height = pack(cells, WIDTH) + PAD, rect = (i) => [cells[i].x0, cells[i].y0, cells[i].w, cells[i].h];
    const pieces = await Promise.all(cells.map(async (c) => ({ input: await sharp(png).extract(c.cut).png().toBuffer(), left: c.x0, top: c.y0 })));
    const blank = [WIDTH - 1, height - 1]; // 没有图的带子取这个空白角
    data[part] = {
      size: [WIDTH, height], scale,
      limbs: limbs.map(({ p }) => p), limbWood: limbs.map(({ p, cell }) => (cell === undefined ? [...blank, ...p[0]] : [cells[cell].x0, cells[cell].y0, r3(cells[cell].x), r3(cells[cell].y)])),
      twigs: twigs.map(({ p, on, front, half, cell }) => [p, [on[0], r3(on[1])], front, half, cell === undefined ? null : rect(cell)]),
      // 图集 x, y, 宽, 高 | 中心 x, y | 根 x, y | 朝向 | 小枝, 位置 | 前后 | 掉下来的那片：图集位置序号（0 为不掉）、中心 x, y、旋转、大小
      tops: tops.map(({ cell, root, dir, twig, u, front, drop }) => { const c = cells[cell]; return [...rect(cell), r1(c.x + c.w / scale / 2), r1(c.y + c.h / scale / 2), ...root.map(r1), r3(dir), twig, r3(u), front, ...(drop ? [drop.kind + 1, ...drop.at.map(r1), r3(drop.turn), r3(drop.size)] : [0])]; }),
      loose: (plans.find((p) => p.part === part).loose ?? []).map(rect),
    };
    if (beads) { // 雨天挂水珠的叶尖：挑低处的，彼此隔开
      const list = []; for (const [i, t] of [...tops.entries()].filter(([, t]) => t.front && t.drop).sort((a, b) => cells[b[1].cell].foot[1] - cells[a[1].cell].foot[1])) { const f = cells[t.cell].foot; if (list.length < beads && f[0] > 6 && f[0] < 1434 && list.every(([x, y]) => Math.hypot(x - f[0], y - f[1]) > 62)) list.push([r1(f[0]), r1(f[1] - 1), i]); }
      data[part].beads = list;
    }
    const image = await sharp({ create: { width: WIDTH, height, channels: 4, background: "#0000" } }).composite(pieces).png().toBuffer(), webp = { effort: 6, smartSubsample: true };
    const phone = async () => { const f = `${OUT}${name}-branch-small.webp`; await sharp(image).resize(Math.round(WIDTH * small)).webp({ ...webp, quality: name === "maple" ? 52 : 64, alphaQuality: name === "maple" ? 40 : 55 }).toFile(f); notes.push(`手机 ${(statSync(f).size / 1024) | 0}KB（${twigs.length} 枝 ${tops.length} 块）`); };
    if (part === "narrow") { await phone(); continue; }
    const file = `${OUT}${name}-${part}.webp`; await sharp(image).webp({ ...webp, quality, alphaQuality: 60 }).toFile(file); notes.push(`${part} ${WIDTH}×${height} ${(statSync(file).size / 1024) | 0}KB（${twigs.length} 枝 ${tops.length} 块）`);
    if (part === "branch" && !plans.some((p) => p.part === "narrow")) await phone();
  }
  writeFileSync(`${DATA}${name}.json`, JSON.stringify(data)); console.log(name, notes.join(" | "), "骨架", `${(statSync(`${DATA}${name}.json`).size / 1024) | 0}KB`);
}

const page = (p) => [p[0] / K, p[1] / K];
function maple(part, SIDE, keep) {
  const scale = 1.5, sheet = sheetOf(scale), { flat, strip } = sheet, P = parts(SIDE), G = [...P.rear, ...P.front];
  const lines = SIDE.limbs.map((l) => even(l.pts.map(([x, y]) => [x, y]), 14)), curves = new Map(G.map((g) => [g.tw, g.P]));
  // 长在哪：先看枝干，再看别的小枝；从画面外伸进来的挂在最近那根枝干的根上，不动
  const homes = new Map(), home = (tw) => {
    if (homes.has(tw)) return homes.get(tw);
    let h; const root = tw.p[0], on = lines.map((l, i) => ({ limb: i, ...nearest(root, l) })).sort((a, b) => a.d - b.d)[0];
    if (tw.from) h = { limb: home(tw.from).limb, twig: tw.from, u: nearest(root, curves.get(tw.from)).u };
    else if (on.d < 20) h = on;
    else { const near = G.filter((g) => g.tw !== tw && !g.tw.from && !g.tw.tip && !g.tw.bare).map((g) => ({ g, ...nearest(root, g.P) })).sort((a, b) => a.d - b.d)[0]; h = near.d < 12 ? { limb: home(near.g.tw).limb, twig: near.g.tw, u: near.u } : { limb: on.limb, u: 0 }; }
    homes.set(tw, h); return h;
  };
  const mine = G.filter((g) => keep(home(g.tw).limb)), own = SIDE.limbs.map((l, i) => ({ l, i })).filter(({ i }) => keep(i)), index = new Map(mine.map((g, i) => [g.tw, i]));
  const limbs = own.map(({ l, i }) => { const p = lines[i], m = LIMB_HALF + 3, xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { p, cell: flat(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m, boughs({ limbs: [l], knots: SIDE.knots.filter((k) => lines.map((q) => nearest(k, q).d).indexOf(Math.min(...lines.map((q) => nearest(k, q).d))) === i) }), K, { whole: true }) }; });
  const twigs = mine.map((g) => { const { tw } = g, h = home(tw), half = Math.max(tw.w[0], tw.w[1]) * 0.62 + 2.6, on = h.twig ? [index.get(h.twig), h.u] : [-1 - own.findIndex(({ i }) => i === h.limb), h.u]; return tw.tip ? { p: even(g.P, 3), on, front: 1, half: 0.01 } : { p: even(g.P, tw.fork ? 3 : 7, 2, 5), on, front: g.rear ? 0 : 1, half: r1(half), cell: strip(g.P, g.draw, r1(half), K, 2, 5) }; });
  const flakes = [0, 1, 2, 3].map((i) => flat(0, 0, 80, 80, loose(i).replace(/(id="|url\(#)(?=[a-z][0-9a-z]*[")])/g, (m) => (m.includes("#b") ? m : `${m}loose${i}-`)), K)), KIND = { crimson: 0, gold: 1, vermilion: 2, orange: 3 }, sized = (i) => { const r = rng(900 + i * 7); r(); return SIZE * (0.94 + r() * 0.14); };
  const owner = new Map(mine.flatMap((g) => g.leaves.map((f) => [f, g]))), tops = [];
  const lay = (list, front) => { for (const f of list) {
    const body = P.leafSvg(f), g = owner.get(f); if (!g) continue;
    const root = page(f.node), c = [f.l.x / K, f.l.y / K], r = f.l.s * 40, i = index.get(g.tw), kind = KIND[f.tone];
    const box = [Math.min(root[0] - 3, c[0] - r), Math.min(root[1] - 3, c[1] - r), Math.max(root[0] + 3, c[0] + r), Math.max(root[1] + 3, c[1] + r)];
    tops.push({ cell: flat(...box, front ? body : `<g opacity=".8">${body}</g>`, K), root, dir: Math.atan2(c[1] - root[1], c[0] - root[0]), twig: i, u: nearest(root, twigs[i].p).u, front, drop: { kind, at: c, turn: (f.l.rot - looseRot(kind)) * D2R, size: f.l.s / sized(kind) / scale } });
  } };
  lay(P.leaves[0], 0);
  SIDE.seeds.forEach(([x, y, , nx, ny], i) => { const on = mine.map((g, j) => ({ j, ...nearest([nx, ny], g.P) })).sort((a, b) => a.d - b.d)[0], limb = lines.map((l, j) => ({ j, ...nearest([nx, ny], l) })).sort((a, b) => a.d - b.d)[0]; if (!keep(limb.j)) return; tops.push({ cell: flat(Math.min(x, nx) - 30, Math.min(y, ny) - 14, Math.max(x, nx) + 30, Math.max(y, ny) + 34, P.seeds[i], K), root: [nx, ny], dir: Math.atan2(y - ny, x - nx), twig: on.j, u: on.u, front: 1 }); });
  lay(P.leaves[1], 1);
  return { part, sheet, limbs, twigs, tops, loose: flakes, beads: part === "left" ? 14 : 8 };
}
const STILL = (x) => [[x, 2000], [x + 20, 2000]]; // 看不见的一小段枝干：苇秆的根都挂在它的根上，不动
function reeds(part, list, seed, stem) {
  const sheet = sheetOf(1.8), { flat, strip } = sheet, limbs = [], twigs = [], tops = [];
  if (stem) { const p = even(R.stemLine(), 12), m = LIMB_HALF + 3, xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); limbs.push({ p, cell: flat(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m, R.leafStem(), 1, { whole: true }) }); }
  limbs.push({ p: STILL(list[0][0]) }); const still = -limbs.length;
  list.forEach((v, i) => {
    const { blades, stalk, plume, k, draw } = R.reedParts(v, seed + i, R.zone), stalkAt = twigs.length + blades.filter((b) => !b.front).length;
    const leaf = (b) => twigs.push({ p: even(b.P, 6, 1, 2), on: [stalkAt, b.t], front: 1, half: r1(b.w * 1.25 + 1.6), cell: strip(b.P, (Q) => { HANDS.amp = 0.2; const s = b.draw(Q); HANDS.amp = 1; return s; }, r1(b.w * 1.25 + 1.6), 1, 1, 2) });
    blades.filter((b) => !b.front).forEach(leaf); twigs.push({ p: even(stalk, 12), on: [still, 0], front: 1, half: r1(3 * k + 1), cell: strip(stalk, draw, r1(3 * k + 1), 1, 0, 0) }); blades.filter((b) => b.front).forEach(leaf);
    if (plume) { const [x, y] = plume.at; tops.push({ cell: flat(x - 90, y - 130, x + 90, y + 40, plume.svg, 1), root: [x, y], dir: plume.dir, twig: stalkAt, u: 1, front: 1 }); }
  });
  return { part, sheet, limbs, twigs, tops };
}
const want = process.argv.slice(2);
if (want.includes("maple")) { resetIds(); await save("maple", [maple("left", LEFT, () => true), maple("right", RIGHT, (i) => i === 1), maple("branch", RIGHT, (i) => i === 0)], { scale: 1.5, small: 0.68, quality: 66 }); }
if (want.includes("reeds")) await save("reeds", [reeds("left", R.L, 11), reeds("right", R.RR.filter((v) => v[1] >= 800), 57), reeds("branch", R.RR.filter((v) => v[1] < 800), 90, true), reeds("narrow", R.PHONE, 130, true)], { scale: 1.8, small: 0.62, quality: 82, defs: R.reedDefs });
