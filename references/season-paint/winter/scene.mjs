// node scene.mjs [melt|frost|snow|heavy|phone ...] [out dir] -> {mode}-{left,right}.png, 2880x1638 transparent, haze included
// melt = 13 thawing at sunset, frost = 14 rime only, snow = 15 freshly covered, heavy = 16 deep snow; one set of branches for all four
import { resetIds, rng, HANDS } from "./lib.mjs"; import { spine, knot } from "./wood.mjs"; import { svgDoc, renderAll, sharp } from "./render.mjs";
import { LAMP, DAY, DUSK, FROST, DEEP, rime, LAMPDEFS, rear, limb, snowOn, snowRuns, Grove, paintGrove, berries, icicle, resample, snowCap, paintTwig, mix } from "./winter.mjs"; import { LEFT, RIGHT } from "./layout.mjs";
const K = 3, W = 2880, H = 1638, VB = `0 0 ${1440 * K} ${819 * K}`, D = Math.PI / 180, k3 = (p) => p.map((q) => q.map((v) => v * K));
const near = (list, x, y) => { let b, m = 1e9; for (const p of list) { const d = Math.hypot(p[0] - x * K, p[1] - y * K); if (d < m) { m = d; b = p; } } return b; };
// a limb closes to a point under the twig that carries it on
export const closed = (l) => { const p = l.pts, e = p.at(-1), q = p.at(-2), d = Math.hypot(e[0] - q[0], e[1] - q[1]), f = 9 / d; return { ...l, pts: [...p.slice(0, -1), [e[0] + (q[0] - e[0]) * f, e[1] + (q[1] - e[1]) * f, e[2]], [e[0], e[1], 1.2]] }; };
export const MODES = {
  melt: { env: DUSK, m: "dusk", limbH: .95, limb: { long: 4.6, cover: .86, gapy: .55 }, grove: { H: [11, 7.6, 5.4], cover: .8, gapy: .7, long: 3.9, full: 2.6, crotch: .4 }, ice: 1 },
  frost: { env: FROST, m: "night", frost: true, grove: { frost: true } },
  snow: { env: DAY, m: "day", limbH: 1.15, limb: { long: 5.4, cover: 1, gapy: .16 }, grove: { H: [13, 9, 6.4], cover: 1, gapy: .3, long: 4, full: 2.5, crotch: .6 } },
  heavy: { env: DEEP, m: "night", limbH: 1.4, limb: { long: 5.6, cover: 1, gapy: .08 }, grove: { H: [15.5, 10.8, 7.4], cover: 1, gapy: .22, long: 4, full: 2.4, crotch: .7 } },
};
// phones keep only the upper right limb and what grows on it
MODES.phone = { ...MODES.heavy, phone: true };
const up = (l) => l.filter((q) => (Array.isArray(q) ? q[1] : q.y) < 420), PHONE = { ...RIGHT, limbs: RIGHT.limbs.filter((l) => ["main", "up", "down"].includes(l.id)), twigs: up(RIGHT.twigs), rearLimbs: [], rearTwigs: RIGHT.rearTwigs.filter((t) => t[0] === 1180), berries: up(RIGHT.berries), rearBerries: [], haze: [[1400, 380, 70, 50, 8]] };
export function plant(S, M, air) { const env = M.env;
  const g = new Grove(S.seed, S.forbid), R = new Grove(S.seed + 50, S.forbid), r = rng(S.seed + 3), sp = Object.fromEntries(S.limbs.map((l) => [l.id, resample(spine(k3(l.pts)), 6)]));
  for (const l of S.limbs) g.block(sp[l.id], -5);
  const grow = (G, L, o) => { for (const [x0, y0, a, len, w0, tr, tp] of L) { const end = [...S.limbs, ...S.rearLimbs].find((l) => l.pts.at(-1)[0] === x0 && Math.abs(l.pts.at(-1)[1] - y0) < 2), [x, y, w] = end ? [x0 - Math.cos(a * D) * 13, y0 - Math.sin(a * D) * 13, end.pts.at(-1)[2] * .98] : [x0, y0, w0 * 1.1]; const n0 = G.twigs.length; G.grow([x * K, y * K], a * D, len, w, 0, { trop: tr * D, kidTrop: tr * D, tp: tp ?? .08, max: 3, dens: .9, gap: 8, seg: 12.6, ...o }); if (G.twigs.length > n0) (G.sprays ??= []).push(G.twigs.slice(n0)); } };
  grow(g, S.twigs); grow(R, S.rearTwigs, { gap: 8 });
  const back = rear(env, air, env.night ? .42 : .4), ends = [...S.limbs, ...S.rearLimbs].map((l) => l.pts.at(-1)), over = (t) => t.lv === 0 && ends.some((e) => Math.hypot(t.pts[0][0] / K - e[0], t.pts[0][1] / K - e[1]) < 20), G = paintGrove(env, g.twigs, { seed: S.seed, over, ...M.grove }), B = paintGrove(back, R.twigs, { seed: S.seed + 1, over, ...M.grove });
  const nodes = g.twigs.flatMap((t) => t.pts.slice(1)), rnodes = R.twigs.flatMap((t) => t.pts.slice(1));
  const limbRuns = (e, l, sd) => M.frost ? [{ svg: rime(e, resample(spine(k3(l.pts)), 4), sd, 1.15), seg: k3(l.pts), H: 0 }, ...snowRuns(k3(l.pts), 4.6, rng(sd), { long: 12, cover: .8, gapy: .6, steep: .5 }).map((s, i) => ({ svg: snowOn(e, s.seg, s.H * 3, sd * 10 + i, { flat: 1, bumps: 3 }), ...s }))] : snowRuns(k3(l.pts), l.H * M.limbH, rng(sd), { steep: .45, full: 2.8, ...M.limb }).map((s, i) => { // on the seat only a thin, level crust
    const m = s.seg[s.seg.length >> 1][0] / K; return { ...s, svg: snowOn(e, s.seg, (l.seat && m > l.seat - 12 ? Math.min(s.H, 3.4) : s.H) * K, sd * 10 + i, l.seat && m > l.seat - 12 ? { flat: 1, bumps: 2 } : {}) }; }), snowLimb = (...a) => limbRuns(...a).map(({ svg }) => svg).join("");
  return { env, back, g, R, G, B, sp, nodes, rnodes, limbRuns, snowLimb };
}
function side(S, M, air) {
  resetIds(); HANDS.amp = 1; const { env, back, G, B, sp, nodes, rnodes, snowLimb } = plant(S, M, air);
  let s = B.wood + B.bud + S.rearLimbs.map((l) => limb(back, closed(l))).join("") + B.tips + B.snow + S.rearLimbs.map((l) => snowLimb(back, l, l.seed)).join("") + S.rearBerries.map((b) => berries(back, near(rnodes, b.x, b.y), b)).join("");
  s += G.wood + G.bud + S.limbs.map((l) => limb(env, closed(l))).join("") + G.tips;
  s += (M.ice ? S.ice : []).map(([x, l, w, sd]) => { const p = sp.main.reduce((a, q) => (Math.abs(q[0] - x * K) < Math.abs(a[0] - x * K) ? q : a)); return icicle(env, p[0], p[1] + p[2] * .46, l * K, w * K, sd); }).join("");
  s += G.snow + S.limbs.map((l) => snowLimb(env, l, l.seed + 2)).join("") + S.berries.map((b) => berries(env, near(nodes, b.x, b.y), b)).join("");
  return `<defs>${LAMPDEFS}</defs>` + s;
}
// far away, out of focus: overlapping lumps of snowy shade, a little dark wood and a few berry specks
const HZ = { day: ["#b3c0e2", "#c4c5e8", "#a7b8dc", "#d3d2ee", "#bccbe8", "#f3eef3", "#9cabd2"], dusk: ["#c9b9e0", "#e6c4d8", "#b5aedb", "#f4cfd0", "#cfc0e6", "#ffdcc6", "#a79fd0"], night: ["#4a5d85", "#54688f", "#41527a", "#5d6f96", "#4b5880", "#7086ac", "#364768"] };
export function haze(S, env) {
  const r = rng(S.seed + 90), pal = HZ[env.night ? "night" : env.dusk ? "dusk" : "day"]; let s = "", top = "";
  for (const [x, y, rx, ry, n] of S.haze) for (let i = 0; i < n * 12; i++) {
    const a = r() * 6.28, d = r() ** .62 * 1.12, X = (x + Math.cos(a) * d * rx) * K, Y = (y + Math.sin(a) * d * ry) * K, w = (7 + r() * 15) * K, q = i % 9;
    if (q === 4) top += `<path d="M${X} ${Y}l${(r() - .5) * 60 * K} ${(r() - .5) * 44 * K}" stroke="${env.wood}" stroke-width="${(2 + r() * 3) * K}" opacity=".6"/>`;
    else if (q === 7 && d < .75 && r() < .34) for (let k = 0; k < 3; k++) top += `<circle cx="${X + (r() - .5) * 60}" cy="${Y + (r() - .5) * 44}" r="${15 + r() * 6}" fill="${env.berry[0]}" opacity=".7"/>`;
    else s += `<ellipse cx="${X}" cy="${Y}" rx="${w}" ry="${w * (.45 + r() * .35)}" transform="rotate(${r() * 40 - 20} ${X} ${Y})" fill="${pal[(r() * 7) | 0]}"/>`;
  }
  return s + top;
}
export const AIR = { dusk: "#dcc3dc", day: "#b7c5e2", night: "#25334f" }, OP = { dusk: .5, day: .5, night: .42 };
if (process.argv[1]?.endsWith("scene.mjs")) {
if (process.env.UNLIT) LAMP.x = -1e7; // 网页的静态图：灯另加
const args = process.argv.slice(2), out = (args.find((a) => /[\\/.]/.test(a)) ?? ".") + "/", names = args.filter((a) => MODES[a]);
await Promise.all((names.length ? names : Object.keys(MODES)).flatMap((n) => (MODES[n].phone ? [["right", PHONE]] : [["left", LEFT], ["right", RIGHT]]).map(async ([d, S]) => {
  const M = MODES[n], m = M.m;
  const [a, h] = await renderAll([{ w: W, h: H, svg: svgDoc(W, H, VB, side(S, M, AIR[m])) }, { w: W / 2, h: H / 2, svg: svgDoc(W / 2, H / 2, VB, haze(S, M.env)) }]);
  const soft = await sharp(await sharp(h).blur(9).png().toBuffer()).resize(W, H, { kernel: "cubic" }).ensureAlpha().linear([1, 1, 1, OP[m]], [0, 0, 0, 0]).png().toBuffer();
  await sharp(soft).composite([{ input: a }]).png().toFile(`${out}${n}-${d}.png`);
})));
}
