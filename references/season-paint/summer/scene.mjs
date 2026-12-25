// node scene.mjs [left,right,haze-left,haze-right,front]  -> transparent 2880x1638 layers, deterministic
import { rng, lerp, clamp, catmull, pathOf, resetIds, D2R } from "./lib.mjs"; import { paintLimb } from "./wood.mjs"; import { prepareLeaf, paintLeaf, paintStalk } from "./leaf.mjs";
import { POSES } from "./types.mjs"; import { svgDoc, renderAll, sharp } from "./render.mjs"; import { LEFT, RIGHT, KEEP, HAZE } from "./layout.mjs";
const K = 3, VB = `0 0 ${1440 * K} ${819 * K}`, W = 2880, H = 1638;
const FACE = ["open", "turn", "openB", "turnB", "below", "fore", "open", "turnB", "openB", "turn", "side", "curl"];
const hit = (pts, R) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return R.some((q) => a < q[2] && c > q[0] && b < q[3] && d > q[1]); };
const turnTo = (a, b, t) => { let d = ((b - a + 540) % 360) - 180; return a + d * t; };

function spray(sp, keep) {
  const r = rng(sp.seed * 7 + 1), c = catmull(sp.pts, false, 20), n = c.length - 1, leaves = [];
  const len = c.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1]) : 0), 0);
  let sd = r() < .5 ? 1 : -1;
  const add = (t, dir, size, o = {}) => {
    const i = Math.min(n - 1, Math.floor(t * n)), p = [lerp(c[i][0], c[i + 1][0], t * n - i), lerp(c[i][1], c[i + 1][1], t * n - i)];
    for (let tries = 0; tries < 9; tries++) {
      const name = o.pose ?? FACE[r() * FACE.length | 0], ps = POSES[name], j = (a) => (r() - .5) * a;
      const a = turnTo(dir, 90, (.22 + r() * .2) * (sp.droop ?? 1)) + j(o.spread ?? 34) + tries * (tries % 2 ? 24 : -24) * (sp.tip ? .5 : 1), k = size / 300 * (.86 + r() * .3) * (tries > 5 ? .8 : 1);
      const l = { ...ps, a, pitch: ps.pitch + j(20), roll: ps.roll + j(22), ph0: ps.ph0 + j(14), ph1: ps.ph1 + j(22), fold: ps.fold + j(10), bend: (ps.bend ?? 0) + j(.18), W: 300 * (.255 + r() * .055), seed: sp.seed * 100 + leaves.length * 3 + tries, ...o.leaf };
      if (sp.layer === 0) { l.dim = .15 + r() * .5; l.air = .2; if (r() < .3) l.glow = .6; } else if (r() < (sp.layer === 1 ? .15 : .04)) l.dim = .3 + r() * .4; else if (!ps.glow && r() < .24) l.glow = .5 + r() * .5;
      const lf = prepareLeaf(l), st = size * (.13 + r() * .1), da = a * D2R, wob = turnTo(dir, a, .5) * D2R, base = [p[0] + Math.cos(wob) * st, p[1] + Math.sin(wob) * st];
      const S = k * K, O = [base[0] * K - lf.base[0] * S, base[1] * K - lf.base[1] * S], world = lf.pieces.map((q) => q.pts.map(([x, y]) => [O[0] + x * S, O[1] + y * S]));
      if (hit([...world.flat().map(([x, y]) => [x / K, y / K]), p], keep)) continue;
      leaves.push({ lf, S, O, world, t, p, base, a: da, k, layer: sp.layer, order: o.order ?? r(), young: l.tone === "young" }); return;
    }
  };
  const t0 = sp.from ?? .26, dirAt = (t) => { const i = Math.min(n - 1, Math.floor(t * n)); return Math.atan2(c[i + 1][1] - c[Math.max(0, i - 1)][1], c[i + 1][0] - c[Math.max(0, i - 1)][0]) / D2R; };
  if (sp.tip) { // 枝梢：左右交替、朝前斜长、越往外越小，末端只有一片顺着枝条的顶叶
    for (let k = 0; k < sp.n; k++) { const t = lerp(t0, .86, (k + (r() - .5) * .3) / (sp.n - 1 || 1)); sd = -sd; add(t, dirAt(t) + sd * (lerp(54, 36, t) + r() * 12), sp.s * lerp(1.04, .62, t), { spread: 14 }); }
    add(.999, dirAt(.98) + sd * -6, sp.s * .6, { pose: r() < .5 ? "open" : "turn", order: 1.2, spread: 10 });
  } else {
  for (let k = 0; k < sp.n; k++) {
    const t = lerp(t0, .95, (k + (r() - .5) * .5) / (sp.n - 1 || 1)), tt = clamp(t, .1, .97), i = Math.min(n - 1, Math.floor(tt * n)), d = Math.atan2(c[i + 1][1] - c[Math.max(0, i - 1)][1], c[i + 1][0] - c[Math.max(0, i - 1)][0]) / D2R;
    sd = -sd; add(tt, d + sd * (46 + r() * 30), sp.s * lerp(1.08, .86, tt));
  }
  const d = Math.atan2(c[n][1] - c[n - 3][1], c[n][0] - c[n - 3][0]) / D2R;
  if (r() < .5) add(.96, d + sd * -38, sp.s * .8, { pose: "open", order: .4 });
  for (const [q, z] of [[0, 34], [sd, 27], [-sd, 22]]) if (!q || r() < .75) add(q ? .985 : .999, d + q * (38 + r() * 16), z + r() * 7, { pose: r() < .5 ? "turn" : "turnB", order: 1.2 + Math.abs(q), leaf: { tone: "young", sun: .8, W: 66, form: "slim", teeth: 9, veins: 4 } });
  }
  leaves.sort((a, b) => a.order - b.order);
  const w = sp.w ?? 4, m = c.filter((_, i) => i % 5 === 0 || i === n), twig = paintLimb(m.map((p, i) => [p[0] * K, p[1] * K, lerp(w, 1.5, Math.pow(i / (m.length - 1), .8)) * K]), { seed: sp.seed, sun: sp.layer && r() < .8 ? [[.12 + r() * .1, .3 + r() * .1]] : [] });
  return { sp, twig, leaves };
}
export function paintAll(list, all, only = list) { // list: leaves in painting order; all: everything that can throw a shadow
  // stalks first: a blade in front may hide where its own stalk starts, never the other way round
  const stalks = only.map((e) => paintStalk(e.p.map((v) => v * K), e.base.map((v) => v * K), e.a, e.young ? .7 : 1.05, e.layer ? {} : { dark: "#64868a", lit: "#a3c7a8" })).join("");
  return stalks + only.map((e) => {
    const i = all.indexOf(e), box = bb(e), over = [];
    for (let j = all.length - 1; j > i && over.length < 5; j--) { const b = bb(all[j]); if (all[j].young || b[0] > box[2] || b[2] < box[0] || b[1] > box[3] || b[3] < box[1]) continue; for (const w of all[j].world) over.push(w.map(([x, y]) => [(x - e.O[0]) / e.S, (y - e.O[1]) / e.S])); }
    return `<g transform="translate(${e.O[0].toFixed(2)} ${e.O[1].toFixed(2)}) scale(${e.S.toFixed(4)})">${paintLeaf(e.lf, over)}</g>`;
  }).join("");
}
const bb = (e) => (e.box ??= (() => { const p = e.world.flat(), x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; })());

// 一侧的小枝、枝干和叶子；atlas.mjs 用它逐片导出
export function compose(S, keep) {
  resetIds();
  const sp = S.sprays.map((s) => spray(s, keep)), rear = sp.filter((s) => !s.sp.layer), fore = sp.filter((s) => s.sp.layer).sort((a, b) => a.sp.layer - b.sp.layer);
  const under = (s) => (e) => !!s.sp.under?.includes(Math.round(e.t * 1000) / 1000); // 挡住枝干接口的叶子放到枝干后面，否则枝干看着像断了
  const L0 = [...rear.flatMap((s) => s.leaves), ...fore.flatMap((s) => s.leaves.filter(under(s)))], L1 = fore.flatMap((s) => s.leaves.filter((e) => !under(s)(e))), all = [...L0, ...L1];
  console.log(all.length, "leaves");
  return { rear, fore, L0, L1, all };
}
export const limbsOf = (S) => S.limbs.map((l) => paintLimb(l.pts.map((p) => p.map((v) => v * K)), l)).join("");
function side(S, keep) {
  const { rear, fore, L0, L1, all } = compose(S, keep);
  return rear.map((s) => s.twig).join("") + paintAll(L0, all) + fore.map((s) => s.twig).join("") + limbsOf(S) + paintAll(L1, all);
}
function haze(list, seed) {
  resetIds(); const r = rng(seed); let s = "";
  for (const [x, y, rx, ry, n] of list) for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()), l = { ...POSES[FACE[r() * FACE.length | 0]], a: 40 + r() * 100, seed: seed * 50 + i }; if (r() < .45) l.glow = .8; else if (r() < .4) l.dim = .5;
    s += `<g transform="translate(${(x + Math.cos(a) * d * rx) * K} ${(y + Math.sin(a) * d * ry) * K}) scale(${(.12 + r() * .07) * K})">${paintLeaf(prepareLeaf(l))}</g>`;
  }
  return s;
}
// 网页用：右侧拆成上枝（小猫趴着的那根，单独晃动，手机也用它）和下枝
export const half = (i) => ({ limbs: [RIGHT.limbs[i]], sprays: RIGHT.sprays.slice(...(i ? [10] : [0, 10])) });
const J = { left: () => side(LEFT, KEEP.left), right: () => side(RIGHT, KEEP.right), "right-upper": () => side(half(0), KEEP.right), "right-lower": () => side(half(1), KEEP.right), "haze-left": () => haze(HAZE.left, 7), "haze-right": () => haze(HAZE.right, 19), front: () => { resetIds(); return paintLimb(RIGHT.limbs[0].pts.map((p) => p.map((v) => v * K)), RIGHT.limbs[0]); } };
if (process.argv[1].endsWith("scene.mjs")) {
const names = process.argv[2] ? process.argv[2].split(",") : Object.keys(J);
await Promise.all(names.map(async (n) => {
  const hz = n.startsWith("haze"), w = hz ? W / 2 : W, h = hz ? H / 2 : H, [b] = await renderAll([{ w, h, svg: svgDoc(w, h, VB, J[n]()) }]);
  await sharp(hz ? await sharp(b).blur(9).png().toBuffer() : b).png().toFile(`_${n}.png`);
}));
}
