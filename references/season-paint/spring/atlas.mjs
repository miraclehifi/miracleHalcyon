// 春季会动的素材：node atlas.mjs → src/assets/season/spring/blossom.webp 与 src/components/reader/scene/painted/blossom-data.json
// 同一种花只放一份，枝上每朵花记的是"哪张小图、放在哪、转多少、多大"；每种花另有少一瓣的样子和那一瓣，飘落的就是它。
// 枝干逐根放，花梗共用一张直的小图，沿曲线铺开。四种春季画面共用这一份。坐标为设计稿像素（1440×819）
import { statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FLOWERS } from "./flowers.mjs";
import { LEFT, RIGHT } from "./layout.mjs";
import { catmull, makeProjector, paintFlower, paintPetal, preparePetal, resetIds } from "./lib.mjs";
import { renderAll, sharp, svgDoc } from "./render.mjs";
import { knot, paintBud, paintLimb, paintStem } from "./wood.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const K = 3, RAD = Math.PI / 180, PAD = 3, WIDTH = 1024;
const SPRITE = 0.36; // 花的图样单位 → 图集像素
const WOOD = 1.8; // 稿像素 → 图集像素
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;

// ---- 小图：先各自画在大画布中央，再裁掉空边
const BOX = 560, half = BOX / 2;
const sprites = {};
for (const [name, flower] of Object.entries(FLOWERS)) {
  const last = flower.petals.length - 1;
  sprites[name] = () => paintFlower(flower);
  sprites[`${name}-bare`] = () => paintFlower({ ...flower, petals: flower.petals.slice(0, last) });
  sprites[`${name}-petal`] = () => paintPetal(flower, preparePetal(flower, { ...flower.petals[last] }, last), []);
}
for (const [name, options] of Object.entries({ "bud-0": { seed: 11, light: 1 }, "bud-1": { seed: 12, light: 1, w: 54, h: 142 }, "bud-2": { seed: 13, light: -1 }, "bud-3": { seed: 14, light: -1, w: 54, h: 142 } })) sprites[name] = () => paintBud(options);
const names = Object.keys(sprites);
const jobs = names.map((name) => { resetIds(); return { w: BOX, h: BOX, svg: svgDoc(BOX, BOX, `${-half / SPRITE} ${-half / SPRITE} ${BOX / SPRITE} ${BOX / SPRITE}`, sprites[name]()) }; });

// 花梗：一段直的，沿弯好的曲线铺
const STEM = { half: 2.8, long: 56, scale: 3 };
resetIds();
jobs.push({ w: Math.ceil(STEM.half * 2 * STEM.scale), h: STEM.long * STEM.scale, svg: svgDoc(Math.ceil(STEM.half * 2 * STEM.scale), STEM.long * STEM.scale, `${-STEM.half * K} 0 ${STEM.half * 2 * K} ${STEM.long * K}`, paintStem([0, 0], [0, STEM.long * K], [[0, STEM.long], [0, STEM.long * 2]], { w0: 5, w1: 3.6, cup: 3.6 })) });

// 枝干：每根单独一块
const woods = [];
const addWood = (limb, knots) => {
  const xs = limb.pts.map((p) => p[0]), ys = limb.pts.map((p) => p[1]), m = 13;
  const x = Math.max(-34, Math.min(...xs) - m), y = Math.min(...ys) - m, w = Math.min(1474, Math.max(...xs) + m) - x, h = Math.max(...ys) + m - y;
  resetIds();
  const body = paintLimb(limb.pts.map((p) => p.map((v) => v * K)), limb) + knots.map(([kx, ky, rot, seed]) => knot(kx * K, ky * K, 0.7, rot, seed)).join("");
  const W = Math.ceil(w * WOOD), H = Math.ceil(h * WOOD);
  woods.push({ limb, page: [x, y], w: W, h: H });
  jobs.push({ w: W, h: H, svg: svgDoc(W, H, `${x * K} ${y * K} ${(W / WOOD) * K} ${(H / WOOD) * K}`, body) });
  return woods.length - 1;
};

// ---- 排布
const line = (pts, n) => { // 等距取 n+1 个点
  const c = catmull(pts, false, 20), run = [0];
  for (let i = 1; i < c.length; i++) run.push(run[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k) => { const s = (run.at(-1) * k) / n; let i = 1; while (i < run.length - 1 && run[i] < s) i++; const t = (s - run[i - 1]) / (run[i] - run[i - 1]); return [0, 1].map((j) => r1(c[i - 1][j] + (c[i][j] - c[i - 1][j]) * t)); });
};
const bezier = (a, b, c, n = 4) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map((k) => r1(u * u * u * a[k] + 3 * u * u * t * c[0][k] + 3 * u * t * t * c[1][k] + t * t * t * b[k])); });
const nearest = ([x, y], pts) => {
  let best = { d: 1e9, u: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], ex = pts[i + 1][0] - ax, ey = pts[i + 1][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))), d = Math.hypot(x - ax - ex * t, y - ay - ey * t);
    if (d < best.d) best = { d, u: (i + t) / (pts.length - 1) };
  }
  return best;
};
// 每侧的主枝（伸出画面外的那两根）与各自的分枝
const isMain = ({ pts }) => pts[0][0] < 0 || pts[0][0] > 1440;
const upper = ([, y]) => y < 500;
const PARTS = [
  { name: "left", side: LEFT, keep: () => true },
  { name: "right", side: RIGHT, keep: (p) => !upper(p) },
  { name: "branch", side: RIGHT, keep: upper },
];
const plans = PARTS.map(({ name, side, keep }) => {
  const mains = side.limbs.filter((l) => isMain(l) && keep(l.pts[1])), subs = side.limbs.filter((l) => !isMain(l) && keep(l.pts[1]));
  const knots = (l) => side.knots.filter((k) => keep(k) && nearest(k, line(l.pts, 20)).d < 6);
  const limbs = mains.map((l) => ({ p: line(l.pts, 20), wood: addWood(l, knots(l)) }));
  const offshoots = subs.map((l) => ({ p: line(l.pts, 7), wood: addWood(l, []) }));
  // 花梗的末端：花心稍后处
  const flowers = side.flowers.filter((f) => keep(f.node)).map((f) => {
    const fl = FLOWERS[f.f], h = makeProjector({ ...fl, roll: 0 }, { a: 0 }).proj3(0, 0, fl.back || (fl.tilt ?? 30) > 46 ? -74 : -34), a = f.rot * RAD, n = f.node;
    const tip = [f.x + (h[0] * Math.cos(a) - h[1] * Math.sin(a)) * f.s, f.y + (h[0] * Math.sin(a) + h[1] * Math.cos(a)) * f.s], dx = tip[0] - n[0], dy = tip[1] - n[1];
    return { art: f.f, x: f.x, y: f.y, s: f.s, rot: f.rot, tip, front: f.behind ? 0 : 1, stem: bezier(n, tip, [[n[0] + dx * 0.3 - dy * 0.14, n[1] + dy * 0.3 + dx * 0.14], [n[0] + dx * 0.75 - dy * 0.1, n[1] + dy * 0.75 + dx * 0.1]]) };
  });
  const buds = side.buds.map((b, i) => ({ b, i })).filter(({ b }) => keep(b.node)).map(({ b, i }) => ({ art: `bud-${(Math.cos(b.rot * RAD) * 0.9 + Math.sin(b.rot * RAD) * 0.5 > 0 ? 0 : 2) + (i % 2)}`, x: b.x, y: b.y, s: b.s, rot: b.rot, tip: [b.x, b.y], front: 0, stem: bezier(b.node, [b.x, b.y], b.c) }));
  const tops = [...flowers.filter((f) => !f.front), ...buds, ...flowers.filter((f) => f.front)];
  const onLimb = (p) => limbs.map((l, i) => ({ on: -1 - i, ...nearest(p, l.p) })).sort((a, b) => a.d - b.d)[0];
  const twigs = [
    ...tops.map(({ stem, front }) => {
      const onSub = offshoots.map((o, i) => ({ on: tops.length + i, ...nearest(stem[0], o.p) })).sort((a, b) => a.d - b.d)[0], main = onLimb(stem[0]), on = onSub && onSub.d < main.d ? onSub : main;
      return { p: stem, on: [on.on, r3(on.u)], front, half: STEM.half, skin: "stem" };
    }),
    ...offshoots.map(({ p, wood }) => { const on = onLimb(p[0]); return { p, on: [on.on, r3(on.u)], front: 1, half: 7, wood }; }),
  ];
  return { name, limbs, twigs, tops };
});

// ---- 装箱
const images = await renderAll(jobs);
const cells = [];
for (const [i, name] of names.entries()) {
  const { data, info } = await sharp(images[i]).trim({ threshold: 2 }).png().toBuffer({ resolveWithObject: true });
  cells.push({ name, input: data, w: info.width, h: info.height, cx: (-info.trimOffsetLeft + info.width / 2 - half) / SPRITE, cy: (-info.trimOffsetTop + info.height / 2 - half) / SPRITE });
}
cells.push({ name: "stem", input: images[names.length], w: jobs[names.length].w, h: jobs[names.length].h });
woods.forEach(({ w, h }, i) => cells.push({ name: `wood-${i}`, input: images[names.length + 1 + i], w, h }));
let x = 0, y = 0, row = 0;
for (const cell of [...cells].sort((a, b) => b.h - a.h)) {
  if (x + cell.w > WIDTH) { x = 0; y += row + PAD; row = 0; }
  cell.x = x; cell.y = y; x += cell.w + PAD; row = Math.max(row, cell.h);
}
// 花苞不掉瓣；那一瓣侧对着人、窄成一条的花也不掉，飘起来不像花瓣
const drops = (art) => !art.startsWith("bud") && Math.min(cell[`${art}-petal`].w, cell[`${art}-petal`].h) > 48;
const height = y + row, cell = Object.fromEntries(cells.map((c) => [c.name, c]));
const rect = (c) => [c.x, c.y, c.w, c.h];
// 一次摆放：图集位置 | 中心在稿中的位置 | 旋转 | 每个图集像素合多少稿像素
const put = (c, { x, y, s, rot }) => { const a = rot * RAD; return [...rect(c), r1(x + (c.cx * Math.cos(a) - c.cy * Math.sin(a)) * s), r1(y + (c.cx * Math.sin(a) + c.cy * Math.cos(a)) * s), r3(a), Math.round((s / SPRITE) * 1e4) / 1e4]; };
const data = { size: [WIDTH, height] };
// 02 里挡住小影子的一丛花：名字 | 稿中左上角 x, y | 宽 | 旋转（设计稿的摆法，从后到前）
const COVER = [["bud-0", 1296, 250, 17, -60], ["bud-0", 1428, 244, 17, 48], ["bud-0", 1312, 236, 15, -30], ["f5", 1300, 236, 56, -24], ["f5", 1396, 232, 56, 22], ["f3", 1350, 240, 54, 4], ["f1", 1316, 258, 60, 20], ["f3", 1330, 246, 56, -16], ["f3", 1372, 246, 58, 10], ["f4", 1398, 276, 54, -8], ["f2", 1384, 260, 58, 60], ["f2", 1348, 264, 56, 0]];
data.cover = COVER.map(([name, cx, cy, w, rot]) => { const c = cell[name], k = w / c.w; return [...rect(c), cx + w / 2, r1(cy + (c.h * k) / 2), r3(rot * RAD), r3(k)]; });
data.petals = Object.keys(FLOWERS).filter((name) => drops(name)).map((name) => rect(cell[`${name}-petal`])); // 03、04 漂在水面上的花瓣
const woodAt = (i) => [cell[`wood-${i}`].x, cell[`wood-${i}`].y, ...woods[i].page.map(r1), WOOD];
for (const { name, limbs, twigs, tops } of plans)
  data[name] = {
    limbs: limbs.map(({ p }) => p), limbWood: limbs.map(({ wood }) => woodAt(wood)),
    twigs: twigs.map(({ p, on, front, half, skin, wood }) => ({ p, on, front, half, ...(skin ? { skin: rect(cell.stem) } : { wood: woodAt(wood) }) })),
    // 摆放（8 个数）| 根部 x, y | 朝向 | 所在小枝 | 前后；会掉瓣的花再带上少一瓣的样子和那一瓣
    tops: tops.map((t, i) => {
      const own = put(cell[t.art], t), [px, py] = t.tip, stem = t.stem, dx = own[4] - px, dy = own[5] - py;
      const dir = Math.hypot(dx, dy) > 6 ? Math.atan2(dy, dx) : Math.atan2(stem[4][1] - stem[3][1], stem[4][0] - stem[3][0]);
      return { at: own, root: [r1(px), r1(py)], dir: r3(dir), twig: i, front: t.front, ...(!drops(t.art) ? { keeps: true } : { bare: put(cell[`${t.art}-bare`], t), petal: put(cell[`${t.art}-petal`], t) }) };
    }),
  };
const file = at("src/assets/season/spring/blossom.webp");
await sharp({ create: { width: WIDTH, height, channels: 4, background: "#0000" } }).composite(cells.map((c) => ({ input: c.input, left: c.x, top: c.y }))).png().toFile("_blossom.png");
await sharp("_blossom.png").webp({ quality: 82, alphaQuality: 88, effort: 6, smartSubsample: true }).toFile(file);
// 手机只有一根枝条，画得也小，用缩小的图集；位置按比例取，骨架数据共用
const small = file.replace("blossom", "blossom-small");
const used = new Set([...plans[2].limbs, ...plans[2].twigs].map(({ wood }) => `wood-${wood}`));
const phone = cells.filter(({ name }) => !name.startsWith("wood-") || used.has(name)).map((c) => ({ input: c.input, left: c.x, top: c.y }));
const sparse = await sharp({ create: { width: WIDTH, height, channels: 4, background: "#0000" } }).composite(phone).png().toBuffer();
await sharp(await sharp(sparse).resize(Math.round(WIDTH * 0.6)).png().toBuffer()).webp({ quality: 74, alphaQuality: 60, effort: 6, smartSubsample: true }).toFile(small);
writeFileSync(at("src/components/reader/scene/painted/blossom-data.json"), JSON.stringify(data));
console.log(`${WIDTH}×${height}`, `${(statSync(file).size / 1024).toFixed(0)}KB，手机 ${(statSync(small).size / 1024).toFixed(0)}KB`, plans.map((p) => `${p.name}: ${p.tops.filter((t) => !t.art.startsWith("bud")).length} 花 ${p.tops.filter((t) => t.art.startsWith("bud")).length} 苞 ${p.twigs.length} 枝`).join(" | "));
