// node paint.mjs <输出目录> [calm|wind|loose|plain] [left|right]（plain：不带虚化团，left/right-plain.png 与单独的 -haze.png，给网页用）  → left/right(-wind).png（2880×1638，透明，含虚化团）、散叶 fall-*.png / ground-*.png
import fs from "node:fs"; import { catmull, rng, lerp, resetIds, id, D2R } from "./lib.mjs"; import { paintLimb, knot } from "./wood.mjs"; import { svgDoc, renderAll, sharp } from "./render.mjs";
import { prepareLeaf, paintLeaf, leafClip, paintPetiole, paintTwig, paintTipBud, paintSeed, PAL, mix } from "./maple.mjs"; import { LEFT, RIGHT, HAZE, ZONE, blow } from "./branches.mjs";
export const K = 3, SIZE = .86; // SIZE：叶子大小（1 ≈ 66px 宽）；枝上与飘落同一数值
const VB = `0 0 ${1440 * K} ${819 * K}`, W = 2880, H = 1638, k = (a) => a.map((v) => v * K);
// 整体淡一点：往暖白靠
for (const T of Object.values(PAL)) for (const c in T) T[c] = mix(T[c], "#fff1e2", { sun: 0, deep: .1, line: .08, tip: .12 }[c] ?? .13);
// 颜色按受光过渡：越靠右上越黄，越靠左下越红；twig.tone 是这根小枝的底色
const ORDER = ["crimson", "vermilion", "orange", "gold"], light = (x, y) => .5 * Math.min(1, (x < 720 ? x : x - 1060) / 380) + .5 * (1 - Math.min(1, Math.max(0, (y - (y < 455 ? 90 : 480)) / 330)));
const NEAR = { crimson: ["crimson", "vermilion"], vermilion: ["vermilion", "crimson", "orange"], orange: ["orange", "vermilion", "gold"], gold: ["gold", "gold", "orange"] };
const toward = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export function grow(tw, HEARTS, wind) {
  const r = rng(tw.seed * 101 + 9), P = catmull(tw.p, false, 14), rear = tw.d ? .36 : 0, leaves = [];
  const len = P.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
  const at = (t) => { const x = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), f = x - i, a = P[i], b = P[i + 1]; return { p: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  const tone = (x, y) => { const base = r() < .7 ? tw.tone : NEAR[tw.tone][(r() * NEAR[tw.tone].length) | 0], q = ORDER.indexOf(base) + Math.round((light(x, y) - .5) * 2.6 + (r() - .5) * .7); return ORDER[Math.min(3, Math.max(0, q))]; };
  const add = (n, dir, l0, big) => {
    let best = null;
    for (let q = 0; q < 18; q++) { // 试几次，挑离别的叶心最远、又不进禁区的位置
      let a = dir + (r() - .5) * .9; a = Math.atan2(Math.sin(a) + .06, Math.cos(a)); if (wind) a = toward(a, .04 + (r() - .5) * .45, .74);
      const l = l0 * (.75 + r() * .55), x = n[0] + Math.cos(a) * l, y = n[1] + Math.sin(a) * l, s = SIZE * (big ? 1.08 : 1) * (.84 + r() * .3) * (rear ? .94 : 1);
      const rot = (Math.atan2(Math.sin(a) + .1, Math.cos(a)) + (r() - .5) * (wind ? .5 : .7)) / D2R, R = s * 100 / K, cx = x + Math.cos(rot * D2R) * R * .5, cy = y + Math.sin(rot * D2R) * R * .5;
      const zone = ZONE(cx, cy, R * .82), near = Math.min(60, ...HEARTS.map((h) => Math.hypot(h[0] - cx, h[1] - cy) * (h[2] === rear ? 1 : 2.1))), score = near - (zone ? 0 : 1000);
      if (!best || score > best.score) best = { score, x, y, s, rot, a, cx, cy };
    }
    if (best.score < 14) return false;
    HEARTS.push([best.cx, best.cy, rear]);
    const d = Math.hypot(best.x - n[0], best.y - n[1]), bend = (r() - .5) * .4, m = [(n[0] + best.x) / 2, (n[1] + best.y) / 2], c = [m[0] - Math.sin(best.a) * d * bend, m[1] + Math.cos(best.a) * d * bend - d * .08], tn = tone(best.cx, best.cy);
    const l = { x: best.x * K, y: best.y * K, s: best.s, rot: best.rot, n: r() < .72 ? 7 : 5, tone: tn, tilt: (wind ? 20 : 8) + r() * 40, az: r() * 360, fold: r() < (wind ? .4 : .2) ? 34 + r() * 24 : r() * 14, droop: .06 + r() * .3, curl: r() < .2 ? .05 : 0, seed: tw.seed * 50 + leaves.length + 3, rear };
    if (l.fold > 20) l.tilt *= .5; leaves.push({ rear, node: k(n), c: k(c), tone: tn, l }); return true;
  };
  let tipped = false;
  if (!tw.bare) {
    const m = tw.fork ? 1 : Math.max(2, Math.round(len * .7 / 29)); for (let i = 0; i < m; i++) { const t = tw.fork ? .55 : lerp(.27, .9, i / (m - 1)), n = at(t); for (const sg of r() < .5 ? [-1, 1] : [1, -1]) if (tw.fork ? r() < .3 : t > .52 ? r() < .86 : r() < .34) add(n.p, n.a + sg * (.85 + r() * .4), 16 + r() * 9); } // 靠主枝的一半少长叶，露出枝条
    const n = at(1); tipped = add(n.p, n.a, 13, !tw.fork); if (!tw.fork) add(n.p, n.a + (r() < .5 ? -1 : 1), 16);
  }
  const wood = (Q, a) => paintTwig(Q.map(k), tw.w[0] * K * .7, tw.w[1] * K * .72, { seed: tw.seed, rear, joint: 1 }) + (tipped ? "" : paintTipBud(...k(Q.at(-1)), a, .7, tw.seed));
  return { tw, P, draw: wood, rear, wood: wood(P, at(.97).a), leaves };
}
// 侧枝：每根小枝中段再分出一两根短枝，朝外斜出，免得只剩一道道长弧
export function forks(tw, wind) {
  if (tw.bare) return []; const r = rng(tw.seed * 37 + 11), P = catmull(tw.p, false, 14), out = []; let sg = r() < .5 ? 1 : -1;
  for (const t of [.36 + r() * .1, .62 + r() * .1]) { const i = Math.floor(t * (P.length - 1)), n = P[i], b = P[i + 1]; let a = Math.atan2(b[1] - n[1], b[0] - n[0]) + sg * (.62 + r() * .3); if (wind) a = toward(a, .05, .4); const l = 30 + r() * 20, k = sg * .16, e = [n[0] + Math.cos(a) * l, n[1] + Math.sin(a) * l], m = [n[0] + Math.cos(a - k) * l * .5, n[1] + Math.sin(a - k) * l * .5];
    if (!ZONE(...e, 14)) continue; // 不伸进简介、顶栏和松鼠的位置
    out.push({ d: tw.d, p: [n, m, e], w: [tw.w[0] * .62, 1.3], tone: tw.tone, seed: tw.seed + 500 + out.length * 37, fork: 1, from: tw }); sg = -sg; }
  return out;
}
// 一侧的全部零件：小枝（含侧枝）和叶子，按绘制顺序；整张图与 atlas.mjs 共用
export function parts(S, wind) {
  resetIds(); const HEARTS = [], tips = S.limbs.map((l, i) => ({ p: l.pts.slice(-4).map((p) => p.slice(0, 2)), w: [.1, .1], tone: i ? "vermilion" : "orange", seed: l.seed + 70, tip: 1 }));
  const G = [...S.twigs, ...S.twigs.flatMap((t) => forks(t, wind)), ...tips].sort((a, b) => (a.d ? 1 : 0) - (b.d ? 1 : 0)).map((t) => { const g = grow(t, HEARTS, wind); if (t.tip) g.wood = ""; return g; }), done = [];
  const fr = G.filter((g) => !g.rear).flatMap((g) => g.leaves);
  for (const f of fr) { const c = fr.filter((g) => { const dx = (g.l.x - f.l.x) / K, dy = (g.l.y - f.l.y) / K, al = dx * .67 - dy * .74, off = Math.abs(dx * .74 + dy * .67); return al > 10 && al < 52 && off < 23; }).length; f.l.gloom = Math.min(.24, c * .08); } // 被右上方叶子挡住光的偏冷
  const leafSvg = (f) => {
    const L = prepareLeaf(f.l), near = done.filter((d) => Math.hypot(d.l.x - f.l.x, d.l.y - f.l.y) < 200); let sh = "";
    if (near.length) { const c = id("q"); sh = `<defs><clipPath id="${c}">${near.map(leafClip).join("")}</clipPath></defs><g clip-path="url(#${c})"><g transform="translate(-8 12)" fill="#8a4a78" opacity=".32" filter="url(#b3)">${leafClip(L)}</g></g>`; }
    done.push(L); return sh + paintPetiole(f.node, [f.l.x, f.l.y], f.c, f.l.s, f.tone, f.rear) + paintLeaf(L);
  };
  const by = (a, b) => a.l.y - b.l.y || a.l.x - b.l.x, rear = G.filter((g) => g.rear), front = G.filter((g) => !g.rear), sorted = (gs) => gs.flatMap((g) => g.leaves).sort(by);
  return { rear, front, leaves: [sorted(rear), sorted(front)], leafSvg, seeds: S.seeds.map(([x, y, rot, nx, ny], i) => paintPetiole(k([nx, ny]), k([x, y]), k([(x + nx) / 2 + 3, (y + ny) / 2 - 2]), .6, "crimson") + paintSeed(x * K, y * K, .8, rot, i + 3)) };
}
export const boughs = (S) => S.limbs.map((l) => paintLimb(l.pts.map(k), l)).join("") + S.knots.map(([x, y, r, s]) => knot(x * K, y * K, .6, r, s)).join("");
export function side(S, wind) {
  const { rear, front, leaves, leafSvg, seeds } = parts(S, wind);
  console.log("leaves", leaves.flat().length);
  return rear.map((g) => g.wood).join("") + `<g opacity=".8">${leaves[0].map(leafSvg).join("")}</g>` + front.map((g) => g.wood).join("") + boughs(S) + seeds.join("") + leaves[1].map(leafSvg).join("");
}
export function haze(list, seed) {
  resetIds(); const r = rng(seed), TN = ["crimson", "vermilion", "vermilion", "orange", "orange", "gold", "gold"]; let o = "";
  for (const [x, y, rx, ry, n] of list) for (let i = 0; i < n * 1.7; i++) { const a = r() * 6.28, d = Math.pow(r(), .62), l = { x: (x + Math.cos(a) * d * rx) * K, y: (y + Math.sin(a) * d * ry) * K, s: .45 + r() * .6, rot: r() * 360, tone: TN[(r() * 7) | 0], tilt: 20, seed: i + 1 }, T = PAL[l.tone]; o += `<g fill="${r() < .6 ? T.lit : T.mid}">${leafClip(prepareLeaf(l))}</g>`; }
  return o;
}
// 散叶：240×240 对应页面 80×80，直接按 1:1 摆放就与枝上一样大。ground 为平躺在地上的角度
export const LOOSE = 80; const T8 = ["crimson", "gold", "vermilion", "orange", "crimson", "gold", "vermilion", "orange"];
export const looseRot = (i) => i * 47 + rng(900 + i * 7)() * 40; // 散叶本身的朝向，风里要让叶尖朝下风
export const loose = (i, ground) => { resetIds(); const r = rng(900 + i * 7 + (ground ? 400 : 0)), rot = i * 47 + r() * 40, l = { x: 120, y: 120, s: SIZE * (.94 + r() * .14), rot, n: r() < .7 ? 7 : 5, tone: T8[i % 8], tilt: ground ? 60 : 18 + r() * 34, az: ground ? 90 : r() * 360, fold: !ground && i % 4 === 3 ? 44 : 8, droop: ground ? .06 : .3, seed: 60 + i * 3 + (ground ? 50 : 0) }, a = (rot + 172) * D2R, q = ground ? .52 : 1, n = [120 + Math.cos(a) * 66, 120 + Math.sin(a) * 66 * q]; return paintPetiole(n, [120, 120], [(n[0] + 120) / 2 + 7, (n[1] + 120) / 2 - 7], l.s * .9, l.tone) + paintLeaf(prepareLeaf(l)); };
if (/autumn[\\/]paint\.mjs$/.test(process.argv[1] ?? "")) {
  const [, , out, what, only] = process.argv; fs.mkdirSync(out, { recursive: true });
  if (what === "loose") { const J = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [["fall", i], ["ground", i]]), b = await renderAll(J.map(([g, i]) => ({ w: 240, h: 240, svg: svgDoc(240, 240, "0 0 240 240", loose(i, g === "ground")) }))); await Promise.all(b.map((x, i) => sharp(x).png().toFile(`${out}/${J[i][0]}-${J[i][1]}.png`))); }
  else for (const [n, S, sd] of [["left", LEFT, 7], ["right", RIGHT, 19]].filter(([n]) => !only || n === only)) { // 逐侧画，两侧一起会占满内存
    if (what === "plain") { const [b] = await renderAll([{ w: W, h: H, svg: svgDoc(W, H, VB, side(S)) }]); fs.writeFileSync(`${out}/${n}-plain.png`, b); const [m] = await renderAll([{ w: 720, h: 410, svg: svgDoc(720, 410, VB, haze(HAZE[n], sd)) }]); await sharp(await sharp(m).resize(W, H, { fit: "fill" }).png().toBuffer()).blur(20).ensureAlpha().linear([1, 1, 1, .42], [0, 0, 0, 0]).png().toFile(`${out}/${n}-haze.png`); continue; }
    const w = what === "wind", [b, h] = await renderAll([{ w: W, h: H, svg: svgDoc(W, H, VB, side(w ? blow(S, n === "right") : S, w)) }, { w: 720, h: 410, svg: svgDoc(720, 410, VB, haze(HAZE[n], sd)) }]);
    const soft = await sharp(await sharp(h).resize(W, H, { fit: "fill" }).png().toBuffer()).blur(20).ensureAlpha().linear([1, 1, 1, .42], [0, 0, 0, 0]).png().toBuffer();
    await sharp(soft).composite([{ input: b }]).png({ compressionLevel: 6 }).toFile(`${out}/${n}${w ? "-wind" : ""}.png`);
  }
}
