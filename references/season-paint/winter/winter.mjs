// Winter painting kit: snow pillows, forking twigs, buds, berries, icicles.
// Units are page pixels x 3. env = DAY / NIGHT palette + lights; `rear` tones a palette back into the air.
import { HANDS, rng, noise1, lerp, clamp, smooth, catmull, pathOf, brush, id } from "./lib.mjs";
import { paintLimb, spine } from "./wood.mjs"; import { LAMP_AT } from "./layout.mjs";
const f1 = (n) => (Math.round(n * 100) / 100).toString();
const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hx(a), B = hx(b); return "#" + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, "0")).join(""); };
export const recolor = (s, f) => s.replace(/#[0-9a-f]{6}/g, f);
const bl = (b) => ` filter="url(#b${b})"`;

export const DAY = {
  sun: [.6, -.8], limb: (s) => s,
  wood: "#434d76", woodD: "#2a3159", woodL: "#8e9dc6", peach: ["#f3d2be", "#dcb0a4", "#b594a2"],
  shade: ["#d9e0f4", "#b9c7e8", "#9aaad7"], deep: "#8292c6", lav: "#cdbfe6", pink: "#f3cfd3", bounce: "#e9eefb",
  lit: "#fffcf6", litSoft: "#fdeee6", litEdge: "#f6cdbb", line: "#6b78a8", litO: .97,
  berry: ["#cf5a62", "#a93f5c", "#6f3158"], berryLit: "#f4a894", berryHi: "#fff0e4", berryLine: "#62284a", stem: "#5a3f63",
  bud: ["#7b5470", "#4a3a62", "#c98f8f"], ice: ["#eef5fd", "#a9bfe2", "#7f97c8"],
};
const nightWood = (c) => { const [r, g, b] = hx(c), l = (r * .3 + g * .59 + b * .11) / 255; return mix(mix("#33425f", "#6f83a8", clamp((l - .15) / .5)), "#8a9dc2", clamp((l - .65) / .3) * .7); };
export const NIGHT = {
  sun: [.6, -.8], limb: (s) => recolor(s, nightWood), night: true,
  wood: "#6f83aa", woodD: "#445575", woodL: "#9db0d2", peach: ["#8295ba", "#7185ab", "#56688c"],
  shade: ["#8396ba", "#6d81a9", "#566a94"], deep: "#46587f", lav: "#7c7fae", pink: "#8b8fb4", bounce: "#7d90b5",
  lit: "#a9bcd6", litSoft: "#93a8c8", litEdge: "#8d9cc0", line: "#2b3856", litO: .9,
  berry: ["#7c2f45", "#64263f", "#3d1c36"], berryLit: "#a7596a", berryHi: "#c0a9bd", berryLine: "#2b1530", stem: "#2f2d49",
  bud: ["#4a4562", "#333753", "#646a8e"], ice: ["#a9bdd8", "#6f87b0", "#4d6390"],
};
// 13: low winter sun. Lit snow goes cream to orange, shade goes violet, wood a little plum
export const DUSK = { ...DAY, dusk: true, sun: [.8, -.6], limb: (s) => recolor(s, (c) => mix(c, "#6a4a72", .16)),
  wood: "#4a436f", woodD: "#2f2a55", woodL: "#a08fc0", peach: ["#f6bf98", "#e39a80", "#b98398"],
  shade: ["#dcd2ec", "#b8b1dd", "#9893cb"], deep: "#7f7cba", lav: "#c9b2e2", pink: "#f2bcc4", bounce: "#e6dcf4",
  lit: "#fff1dc", litSoft: "#ffdcbb", litEdge: "#f6ab88", line: "#6d6399",
  berry: ["#d2504f", "#a93a55", "#6c2b55"], berryLit: "#ffab80", ice: ["#fdeee6", "#bdb8e2", "#8f8fc8"] };
export const LAMP = { x: LAMP_AT.x * 3, y: LAMP_AT.y * 3, R: 250 * 3 };
// 14: the snow has blown off and rime is left; wood a little clearer, frost close to white
export const FROST = { ...NIGHT, wood: "#6379a4", woodD: "#3b4b70", woodL: "#a8bde0", rime: ["#e6effd", "#c3d5f2", "#9db6de"], capZ: .55 };
// 16: deep snow has to read as snow, not as pale wood
export const DEEP = { ...NIGHT, lit: "#c6d4e9", litSoft: "#a6b9d8", litEdge: "#929fc6", shade: ["#8195bc", "#647aa5", "#4c608c"], deep: "#3d4e78", woodD: "#2f3e5e", line: "#22304e" };
export const LAMPDEFS = [
  ["lampS", [[0, "#ffeec2", 1], [.3, "#ffdc9c", .96], [.55, "#f6bd70", .8], [.78, "#e39a5c", .4], [1, "#d08858", 0]]],
  ["lampW", [[0, "#ffcf86", .98], [.35, "#eaa257", .9], [.65, "#bf7646", .6], [1, "#8c5a48", 0]]],
  ["lampA", [[0, "#ffc574", .7], [.3, "#f2ae68", .46], [.6, "#cf8d68", .22], [1, "#a87a70", 0]]],
].map(([n, st]) => `<radialGradient id="${n}" gradientUnits="userSpaceOnUse" cx="${LAMP.x}" cy="${LAMP.y}" r="${LAMP.R}">${st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`).join("");
export function rear(env, air, t) {
  const f = (v) => (typeof v === "string" && v[0] === "#" ? mix(v, air, t) : Array.isArray(v) && typeof v[0] === "string" ? v.map((c) => mix(c, air, t)) : v);
  const e = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, f(v)]));
  e.limb = (s) => recolor(env.limb(s), (c) => mix(c, air, t)); e.dim = 1 - t; return e;
}

// ------------------------------------------------------------ geometry
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function resample(pts, step, closed = false) {
  const src = closed ? [...pts, pts[0]] : pts, out = [src[0].slice()]; let acc = 0;
  for (let i = 1; i < src.length; i++) {
    const a = src[i - 1], b = src[i], l = dist(a, b); let s = step - acc;
    while (s <= l) { out.push(a.map((v, k) => lerp(v, b[k], s / l))); s += step; }
    acc = l - (s - step);
  }
  return out;
}
const smoothLoop = (p, n) => { for (let k = 0; k < n; k++) p = p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return [q[0] * .5 + (a[0] + b[0]) * .25, q[1] * .5 + (a[1] + b[1]) * .25]; }); return p; };
const orient = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a > 0 ? p : [...p].reverse(); };
// outward normals of a clockwise (screen) loop, averaged over a window
function normals(p, win) {
  const n = p.length; return p.map((_, i) => { const a = p[(i - win + n * 4) % n], b = p[(i + win) % n], l = dist(a, b) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
}
// The heart of the style: a patch of light with a clean edge that hugs the side facing `dir`.
// Returns closed polygons; depthAt(i, facing) gives how far the light reaches in.
function litPatches(p, nr, dirAt, depthAt, thr = .12) {
  const n = p.length, f = p.map((q, i) => { const d = dirAt(q); return nr[i][0] * d[0] + nr[i][1] * d[1]; }), on = f.map((v) => v > thr), out = [];
  if (on.every(Boolean)) return [p];
  const s0 = on.findIndex((v, i) => v && !on[(i + n - 1) % n]); if (s0 < 0) return [];
  let run = null;
  for (let k = 0; k <= n; k++) {
    const i = (s0 + k) % n;
    if (k < n && on[i]) (run ??= []).push(i); else if (run) { out.push(run); run = null; }
  }
  return out.filter((r) => r.length > 3).map((r) => {
    const inner = r.map((i, k) => { const e = Math.sin(Math.PI * clamp(k / (r.length - 1))) ** .6, d = depthAt(i, f[i]) * e; return [p[i][0] - nr[i][0] * d, p[i][1] - nr[i][1] * d]; });
    let sm = inner; for (let q = 0; q < 3; q++) sm = sm.map((v, k) => (k && k < sm.length - 1 ? [(sm[k - 1][0] + v[0] + sm[k + 1][0]) / 3, (sm[k - 1][1] + v[1] + sm[k + 1][1]) / 3] : v));
    // push the outside a touch outwards so that the clip cuts it clean
    return [...r.map((i) => [p[i][0] + nr[i][0] * 3, p[i][1] + nr[i][1] * 3]), ...sm.reverse()];
  });
}
const toLamp = (q) => { const d = [LAMP.x - q[0], LAMP.y - q[1]], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l]; };
export const lampAt = (q) => smooth(LAMP.R, 50, Math.hypot(LAMP.x - q[0], LAMP.y - q[1]));

// ------------------------------------------------------------ snow body
// outline -> painted snow. th = thickness, used to scale the brushwork
export function paintSnowShape(env, loop, th, seed) {
  const small = th < 13, p = resample(orient(loop), clamp(th / 7, 1.2, 4), true), r = rng(seed + 7), nz = noise1(seed + 8), nz2 = noise1(seed + 9);
  const st = clamp(th / 7, 1.2, 4), nr = normals(p, Math.max(2, Math.round(th * .22 / st))), d = pathOf(p), c = id("s"), g = id("s");
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const W = x1 - x0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  // shade runs across the thickness, not along the pillow
  const fall = [cx + th * .2, cy - (y1 - y0) * .5, cx - th * .2, cy + (y1 - y0) * .5];
  let s = `<defs><clipPath id="${c}"><path d="${d}"/></clipPath><linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${f1(fall[0])}" y1="${f1(fall[1])}" x2="${f1(fall[2])}" y2="${f1(fall[3])}"><stop offset="0" stop-color="${env.shade[0]}"/><stop offset=".55" stop-color="${env.shade[1]}"/><stop offset="1" stop-color="${env.shade[2]}"/></linearGradient></defs>`;
  let b = `<path d="${d}" fill="url(#${g})"/>`;
  if (!small) {
    // hue drift in the shade
    const B = th > 34 ? 8 : th > 20 ? 5 : 3;
    for (let k = 0; k < Math.max(1, W / (th * 2.4)); k++) {
      const i = Math.floor(r() * p.length), q = p[i], R = th * (.35 + r() * .35);
      b += `<ellipse cx="${f1(q[0] - nr[i][0] * th * .3)}" cy="${f1(q[1] - nr[i][1] * th * .3)}" rx="${f1(R * 1.7)}" ry="${f1(R)}" fill="${[env.lav, env.pink, env.bounce, env.lav][k % 4]}" opacity="${k % 4 === 2 ? .6 : .5}"${bl(B)}/>`;
    }
    // darker underside facets: crisp lower brush marks
    for (const q of litPatches(p, nr, () => [-.45, .9], (i, f) => th * .34 * f * (.35 + 1.1 * nz2(i * st / th * .9)), .25)) b += `<path d="${pathOf(q)}" fill="${env.deep}" opacity=".5"/>`;
  }
  // sunlight
  const at = (i) => .08 + 1.3 * smooth(.26, .72, nz(i * st / th * .5 + 3)) + .2 * nz2(i * st / th * 1.7);
  const dep = (m) => (i, f) => th * .62 * m * smooth(0, .85, f) * at(i), sun = () => env.sun;
  if (!small) for (const q of litPatches(p, nr, sun, dep(1.35), .02)) b += `<path d="${pathOf(q)}" fill="${env.litEdge}" opacity="${env.night ? .4 : .42}"${bl(th > 26 ? 5 : 3)}/>`;
  for (const q of litPatches(p, nr, sun, dep(small ? 1.15 : 1.12), .06)) b += `<path d="${pathOf(q)}" fill="${env.litSoft}" opacity=".75"${small ? "" : bl(1)}/>`;
  for (const q of litPatches(p, nr, sun, dep(small ? .8 : .92), .1)) b += `<path d="${pathOf(q)}" fill="${env.lit}" opacity="${env.litO}"/>`;
  if (!small) for (let k = 0; k < W / (th * 2.2); k++) { // a few angular dry touches inside
    const i = Math.floor(r() * p.length), q = p[i], a = th * (.3 + r() * .5), h = th * (.05 + r() * .09), dd = th * (.35 + r() * .25), o = [q[0] - nr[i][0] * dd, q[1] - nr[i][1] * dd], t = [-nr[i][1], nr[i][0]];
    const P = (u, v) => [o[0] + t[0] * u * a + nr[i][0] * v * h, o[1] + t[1] * u * a + nr[i][1] * v * h];
    b += `<path d="${pathOf([P(-1, 0), P(-.3, 1), P(.7, .7), P(1, -.1), P(.2, -1)])}" fill="${r() < .5 ? env.lit : env.shade[1]}" opacity="${f1(.25 + r() * .25)}"/>`;
  }
  // thin shadows of the twigs overhead fall across the bright top
  if (th > 17) for (let k = 0; k < W / (th * 4.2) - .3; k++) {
    const X = x0 + W * (k + .2 + r() * .7) / Math.max(1, W / (th * 4.2)), w = th * (.1 + r() * .32), lean = -th * (.5 + r() * .5), P = catmull([[X, y0 - 6], [X + w, y0 - 6], [X + w * 1.25 + lean * .3, lerp(y0, y1, .3)], [X + w * .7 + lean * .5, cy + th * .1], [X + w * 1.7 + lean, y1 + 4], [X - w * .5 + lean, y1 + 4], [X - w * .1 + lean * .75, cy + th * .16], [X + lean * .2, lerp(y0, y1, .34)]], true, 5);
    b += `<path d="${pathOf(P)}" fill="${mix(env.shade[1], env.lav, r() * .7)}" opacity="${f1(.34 + r() * .3)}"/>`;
  }
  if (env.night || env.dusk) {
    const L = lampAt([cx, cy]);
    if (L > .015) {
      b += `<path d="${d}" fill="url(#lampA)" opacity=".38"/>`;
      for (const q of litPatches(p, nr, toLamp, (i, f) => th * (.2 + .5 * L) * smooth(0, .8, f) * (at(i) + .2), 0)) b += `<path d="${pathOf(q)}" fill="url(#lampA)"/>`;
      for (const q of litPatches(p, nr, toLamp, (i, f) => th * (.12 + .42 * L) * smooth(.05, .8, f) * at(i), .1)) b += `<path d="${pathOf(q)}" fill="url(#lampS)"/>`;
    }
  }
  s += `<g clip-path="url(#${c})">${b}</g>`;
  // contour: only where the form turns from the light, and never all the way round
  const lw = small ? .8 : 1, ring = [...p, p[0]], cw = (t, k) => { const i = k % p.length, f = nr[i][0] * env.sun[0] + nr[i][1] * env.sun[1]; return lw * (.45 + 1.5 * smooth(.35, .8, nz(i * .05))) * smooth(.62, -.15, f) * smooth(.12, .4, nz2(i * .035 + 5)); };
  return s + `<path d="${brush(ring, cw)}" fill="${env.line}" opacity=".8"/>`;
}

// Snow lying on a stretch of wood. seg = [x, y, w] points, H = height of the pillow
export function snowOn(env, seg, H, seed, o = {}) {
  HANDS.amp = clamp(H / 40, .12, .6);
  const p = resample(seg, 3), n = p.length; if (n < 5) return "";
  const r = rng(seed), nz = noise1(seed + 1), len = n * 3;
  const m = o.bumps ?? Math.max(1, Math.round(len / (H * 2.5))), B = [];
  for (let k = 0; k < m; k++) { const c = (k + .5 + (m > 1 ? (r() - .5) * .5 : 0)) / m; B.push([c, (.78 + r() * .5) / m, (.5 + r() * .62) * (o.flat ? .8 : 1)]); }
  const top = [], bot = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = p[Math.max(0, i - 3)], b = p[Math.min(n - 1, i + 3)], l = dist(a, b) || 1;
    let N = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (N[1] > 0) N = [-N[0], -N[1]];
    let u = [N[0] * .5, N[1] * .5 - .5]; const ul = Math.hypot(...u) || 1; u = [u[0] / ul, u[1] / ul];
    const flat = Math.abs(b[0] - a[0]) / l, w = p[i][2], e = Math.pow(clamp(1 - Math.abs(2 * t - 1) ** (2 + len / H / 3)), .5);
    let h = 0; for (const [c, bw, ah] of B) { const x = (t - c) / bw; h += Math.pow(Math.max(0, ah * Math.pow(Math.max(0, 1 - x * x), .62)), 4); } h = Math.pow(h, .25);
    h = H * Math.max(h, .3) * e * lerp(.5, 1, smooth(.3, .85, flat)) * (.92 + .16 * nz(i * .1));
    const sag = (w * (.08 + .44 * nz(i * 3 / (o.flat ? 34 : Math.max(9, H * 1.25)) + 9) + .1 * nz(i * .35)) + (o.over ?? .08) * H) * e;
    top.push([p[i][0] + u[0] * (w * .42 + h), p[i][1] + u[1] * (w * .42 + h)]);
    bot.push([p[i][0] + N[0] * (w * .42 - sag), p[i][1] + N[1] * (w * .42 - sag)]);
  }
  const loop = smoothLoop([...top, ...bot.reverse()], Math.round(clamp(H / 7, 2, 7)));
  const under = `<path d="${brush(bot.slice(2, -2).map(([x, y]) => [x - 1, y + H * .05 + .6]), (t) => clamp(H * .14, 1, 5) * Math.sin(Math.PI * t))}" fill="${env.woodD}" opacity=".5"/>`;
  const s = (o.noUnder || seg[0][2] < 16 ? "" : under) + paintSnowShape(env, loop, H * 1.05, seed); HANDS.amp = 1; return s;
}
// free lump: round cap on a bud, berry or fork
export function snowCap(env, x, y, w, h, seed, lean = 0) {
  HANDS.amp = .25; const r = rng(seed), q = [];
  const k = [[-1, .1], [-.92, -.42], [-.5, -.88], [.05, -1.02], [.55, -.86], [.95, -.4], [1.02, .1], [.72, .34], [.4, .16], [.08, .38], [-.3, .18], [-.68, .36]];
  for (const [a, b] of k) q.push([x + a * w * (.92 + r() * .16) - b * lean * h, y + b * h * (.88 + r() * .24)]);
  const s = paintSnowShape(env, catmull(q, true, 8), Math.min(w * 1.2, h * 1.2), seed); HANDS.amp = 1; return s;
}

// ------------------------------------------------------------ wood
export function paintTwig(env, pts, seed, ease = 0) { // ease: length over which the root swells up (twigs that carry a limb on)
  HANDS.amp = .25;
  const c = resample(spine(pts, 8), 5); c.push(pts.at(-1).slice()); const n = c.length, nz = noise1(seed), nz2 = noise1(seed + 1); if (n < 3) return "";
  const nodes = pts.slice(1, -1), W = (t, i) => { const w = c[Math.min(n - 1, i)][2]; let k = 0; for (const q of nodes) k = Math.max(k, smooth(w * 1.6 + 4, 0, dist(q, c[i]))); return w * (1 + .32 * k + .22 * (nz(i * .5) - .5)) * (ease ? lerp(.12, 1, smooth(0, ease, i * 5)) : 1); };
  const d = brush(c, W), cl = id("t");
  let s = `<path d="${d}" fill="${env.wood}"/>`;
  // light and shade run beside each other along the grain, breaking off at the nodes
  const N = c.map((_, i) => { const a = c[Math.max(0, i - 2)], b = c[Math.min(n - 1, i + 2)], l = dist(a, b) || 1; let q = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return q[0] * env.sun[0] + q[1] * env.sun[1] < 0 ? [-q[0], -q[1]] : q; });
  const off = (k) => c.map((q, i) => [q[0] + N[i][0] * q[2] * k, q[1] + N[i][1] * q[2] * k]);
  s += `<path d="${brush(off(-.26), (t, i) => c[i][2] * .46 * smooth(.3, .55, nz2(i * .16)))}" fill="${env.woodD}" opacity=".85"/>`;
  s += `<path d="${brush(off(.2), (t, i) => c[i][2] * .4 * smooth(.42, .62, nz(i * .13 + 4)))}" fill="${env.woodL}" opacity=".85"/>`;
  s += `<path d="${brush(off(.1), (t, i) => c[i][2] * .7 * smooth(.6, .7, nz2(i * .07 + 11)))}" fill="${env.peach[seed % 2]}" opacity=".95"/>`;
  s += lampRim(env, orient([...off(.5), ...off(-.5).reverse()]), c[0][2]);
  HANDS.amp = 1; return s;
}
function lampRim(env, loop, w) {
  if (!env.night && !env.dusk) return "";
  const near = Math.max(...loop.filter((_, i) => i % 5 === 0).map(lampAt)); if (near < .03) return "";
  const p = resample(loop, Math.max(2, w / 6), true), nr = normals(p, 2), nz = noise1(Math.round(w * 7) + 3), c = id("r"), d = pathOf(p);
  let g = ""; const st = Math.max(2, w / 6);
  for (const q of litPatches(p, nr, toLamp, (i, f) => w * .7 * smooth(0, .6, f) * smooth(.2, .7, nz(i * st / 70)), .05)) g += `<path d="${pathOf(q)}" fill="url(#lampA)"/>`;
  for (const q of litPatches(p, nr, toLamp, (i, f) => w * .52 * smooth(0, .6, f) * smooth(.34, .75, nz(i * st / 38 + 20)), .05)) g += `<path d="${pathOf(q)}" fill="url(#lampW)"/>`;
  return `<defs><clipPath id="${c}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${c})">${g}</g>`;
}
export function limb(env, l) {
  const pts = l.pts.map((q) => q.map((v) => v * 3));
  let s = env.limb(paintLimb(pts, env.night ? { ...l, sun: (l.sun ?? []).map((q) => [q[0], q[1], 1]) } : l));
  if (env.night || env.dusk) { const c = resample(spine(pts), 8), n = c.length, N = c.map((_, i) => { const a = c[Math.max(0, i - 2)], b = c[Math.min(n - 1, i + 2)], k = dist(a, b) || 1; return [(b[1] - a[1]) / k, -(b[0] - a[0]) / k]; }), o = (k) => c.map((q, i) => [q[0] + N[i][0] * q[2] * k, q[1] + N[i][1] * q[2] * k]); s += lampRim(env, orient([...o(.5), ...o(-.5).reverse()]), c[n >> 1][2]); }
  return s;
}
// pointed winter bud, sitting at (x, y), heading a
export function paintWBud(env, x, y, a, z, seed, cap) {
  HANDS.amp = .12; const C = Math.cos(a), S = Math.sin(a), P = (l) => l.map(([u, v, k]) => [x + (u * C - v * S) * z, y + (u * S + v * C) * z, k]);
  const lit = -S * env.sun[0] * -1 + C * env.sun[1] > 0 ? 1 : -1; // side (v) that faces the sun
  const d = pathOf(catmull(P([[-.12, -.3], [.35, -.62], [.95, -.6], [1.7, -.26], [2.25, 0, 1], [1.7, .3], [.95, .62], [.35, .6], [-.12, .3]]), true, 6));
  let s = `<path d="${d}" fill="${env.bud[1]}"/>`;
  s += `<path d="${pathOf(catmull(P([[.2, .05 * lit], [.7, .08 * lit], [1.5, .02], [2.1, .01, 1], [1.6, .3 * lit], [.95, .56 * lit], [.35, .5 * lit]]), true, 6))}" fill="${env.bud[0]}"/>`;
  s += `<path d="${pathOf(catmull(P([[.5, .3 * lit], [1.05, .26 * lit], [1.6, .16 * lit], [1.2, .42 * lit], [.75, .5 * lit]]), true, 6))}" fill="${env.bud[2]}" opacity=".9"/>`;
  s += `<path d="${pathOf(P([[.0, -.3], [.55, -.1], [.75, .3], [.62, .36], [.4, .02], [-.02, -.18]]))}" fill="${env.woodD}" opacity=".5"/>`;
  if ((env.night || env.dusk) && lampAt([x, y]) > .05) s += `<path d="${d}" fill="url(#lampW)" opacity=".55"/>`;
  HANDS.amp = 1;
  if (cap) { const m = P([[1.25, 0]])[0], top = m[1] - z * .42; s += snowCap(env, m[0], top, z * (.75 + Math.abs(C) * .45), z * .72, seed); }
  return s;
}
export function paintBerry(env, x, y, R, seed, down = 1.5) {
  HANDS.amp = .2; const r = rng(seed), nz = noise1(seed + 2), q = [], rot = r() * 6;
  for (let k = 0; k < 72; k++) { const a = k / 72 * 6.283; q.push([x + Math.cos(a) * R * (1 + .05 * (nz(k * .11) - .5)), y + Math.sin(a) * R * (1.0 + .05 * (nz(k * .11 + 7) - .5))]); }
  const nr = normals(q, 4), d = pathOf(q), c = id("y"), base = seed % 3 ? env.berry[0] : mix(env.berry[0], env.berry[1], .45);
  let b = `<path d="${d}" fill="${base}"/>`;
  for (const p of litPatches(q, nr, () => [-.7, .72], (i, f) => R * 1.25 * smooth(-.2, .8, f) * (.7 + .5 * nz(i * .067)), -.2)) b += `<path d="${pathOf(p)}" fill="${env.berry[1]}" opacity=".85"${bl(1)}/>`;
  for (const p of litPatches(q, nr, () => [-.6, .8], (i, f) => R * .55 * smooth(0, .9, f) * (.6 + .6 * nz(i * .055 + 4)), .1)) b += `<path d="${pathOf(p)}" fill="${env.berry[2]}" opacity=".62"${bl(1)}/>`;
  b += `<ellipse cx="${f1(x - R * .5)}" cy="${f1(y + R * .55)}" rx="${f1(R * .4)}" ry="${f1(R * .22)}" transform="rotate(38 ${f1(x - R * .5)} ${f1(y + R * .55)})" fill="${env.lav}" opacity=".5"${bl(2)}/>`;
  for (const p of litPatches(q, nr, () => env.sun, (i, f) => R * .85 * smooth(.1, .9, f) * (.35 + .85 * nz(i * .078 + 9)), .3)) b += `<path d="${pathOf(p)}" fill="${env.berryLit}" opacity=".8"/>`;
  const hx0 = x + R * .42, hy = y - R * .46; b += `<path d="${pathOf([[hx0 - R * .2, hy - R * .06], [hx0 + R * .02, hy - R * .2], [hx0 + R * .24, hy + R * .06], [hx0 + R * .1, hy + R * .16]])}" fill="${env.berryHi}" opacity=".85"/>`;
  if ((env.night || env.dusk) && lampAt([x, y]) > .03) { b += `<path d="${d}" fill="url(#lampA)" opacity=".6"/>`; for (const p of litPatches(q, nr, toLamp, (i, f) => R * .7 * smooth(.1, .9, f) * (.5 + .7 * nz(i * .078)), .25)) b += `<path d="${pathOf(p)}" fill="url(#lampW)"/>`; }
  let s = `<defs><clipPath id="${c}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${c})">${b}</g>`;
  // dried calyx star at the free end
  const a = down + (r() - .5) * .5, ex = x + Math.cos(a) * R * .72, ey = y + Math.sin(a) * R * .72;
  for (let k = 0; k < 5; k++) { const t = rot + k * 1.2566, l = R * .26; s += `<path d="${pathOf([[ex + Math.cos(t - .7) * l * .35, ey + Math.sin(t - .7) * l * .3], [ex + Math.cos(t) * l, ey + Math.sin(t) * l * .75], [ex + Math.cos(t + .7) * l * .35, ey + Math.sin(t + .7) * l * .3]])}" fill="${env.berryLine}"/>`; }
  s += `<path d="${brush([...q, q[0]], (t, k) => (.4 + 1.5 * smooth(.35, .8, nz(k * .09 + 3))) * smooth(.75, 0, nr[k % 72][0] * env.sun[0] + nr[k % 72][1] * env.sun[1]))}" fill="${env.berryLine}" opacity=".75"/>`;
  HANDS.amp = 1; return s;
}
// hanging cluster: node = where it leaves the twig (x3 units)
export function berries(env, node, o) {
  const r = rng(o.seed), n = o.n ?? 7, R = (o.r ?? 5) * 3, sw = R / 15, a0 = o.a ?? 1.5, L = (o.len ?? 16) * 3, L1 = L * .45;
  const hub = [node[0] + Math.cos(a0) * L1 + 3, node[1] + Math.sin(a0) * L1], list = [];
  for (let k = 0; k < n * 14 && list.length < n; k++) {
    const a = a0 + (r() - .5) * 2.5, l = L * (.35 + r() * .75), q = [hub[0] + Math.cos(a) * l, hub[1] + Math.sin(a) * l + 4, R * (.84 + r() * .26)];
    if (list.every((p) => dist(p, q) > R * 1.62)) list.push(q);
  }
  HANDS.amp = .15; let s = "";
  const st = (a, b, w0, w1, bend) => { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([lerp(a[0], b[0], t) + bend * Math.sin(t * 3.14), lerp(a[1], b[1], t) + Math.abs(bend) * .2 * Math.sin(t * 3.14)]); } return `<path d="${brush(p, (t) => lerp(w0, w1, t) + 2.2 * sw * smooth(.85, 1, t))}" fill="${env.stem}"/><path d="${brush(p.map(([x, y]) => [x + .7 * sw, y - .5 * sw]).slice(2, 12), (t) => w1 * .5 * Math.sin(3.14 * t))}" fill="${env.peach[1]}" opacity=".7"/>`; };
  s += st(node, hub, 5 * sw, 3.6 * sw, 3 * sw);
  for (const q of list) s += st(hub, [q[0], q[1] - q[2] * .8], 2.6 * sw, 2.2 * sw, (r() - .5) * 8 * sw);
  list.sort((a, b) => a[1] - b[1]);
  list.forEach((q, i) => { s += paintBerry(env, q[0], q[1], q[2], o.seed * 10 + i); if (i < n * .55 || r() < .3) s += snowCap(env, q[0] + 1, q[1] - q[2] * .72, q[2] * (.7 + r() * .22) * (env.capZ ?? 1), q[2] * (.5 + r() * .22) * (env.capZ ?? 1), o.seed * 20 + i); });
  if (o.cap && !env.capZ) s += snowCap(env, hub[0] + o.cap[0] * 3, hub[1] + o.cap[1] * 3, o.cap[2] * 3, o.cap[3] * 3, o.seed + 60);
  return s;
}
export function icicle(env, x, y, l, w, seed) {
  if (env.dusk) { l *= 1.45; w *= 1.12; }
  HANDS.amp = .2; const nz = noise1(seed), p = [], W = (t) => w * (1 - t) ** .75 * (.8 + .45 * nz(t * 6)) + .8; for (let i = 0; i <= 24; i++) p.push([x + Math.sin(i * .2 + seed) * .6, y + l * i / 24]);
  const g = id("n"); let s = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${env.ice[0]}"/><stop offset=".5" stop-color="${env.ice[1]}" stop-opacity=".88"/><stop offset="1" stop-color="${env.ice[0]}" stop-opacity=".95"/></linearGradient></defs>`;
  s += `<path d="${brush(p, W)}" fill="url(#${g})"/><path d="${brush(p.map(([a, b]) => [a - w * .2, b]), (t) => W(t) * .3)}" fill="${env.ice[2]}" opacity=".7"/><path d="${brush(p.map(([a, b]) => [a + w * .16, b]).slice(1, 20), (t) => W(t * .8) * .34 * Math.sin(3.14 * t))}" fill="${env.lit}"/>`;
  if ((env.night || env.dusk) && lampAt([x, y]) > .05) s += `<path d="${brush(p, (t) => W(t) * .7)}" fill="url(#lampS)" opacity=".7"/>`;
  if (env.dusk) s += `<path d="${brush(p.map(([a, b]) => [a + w * .24, b]).slice(3), (t) => W(t * .88 + .12) * .34)}" fill="#ffa869" opacity=".9"/><circle cx="${f1(x)}" cy="${f1(y + l * .97)}" r="${f1(w * .3)}" fill="#ffe2b4"/>`;
  HANDS.amp = 1; return s;
}

// hoarfrost: short feathery needles standing on the upper side of the wood, longest where it is thin
export function rime(env, c, seed, z = 1) {
  const r = rng(seed + 5), nz = noise1(seed + 6), n = c.length, P = ["", "", ""], ed = []; if (n < 4) return "";
  for (let i = 0; i < n; i++) {
    const a = c[Math.max(0, i - 2)], b = c[Math.min(n - 1, i + 2)], l = dist(a, b) || 1; let N = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (N[0] * .35 - N[1] < 0) N = [-N[0], -N[1]];
    const w = c[i][2], q = [c[i][0] + N[0] * w * .42, c[i][1] + N[1] * w * .42]; ed.push(q);
    const m = nz(i * .11), k = m > .28 ? 1 + (r() < m ? 1 : 0) + (w > 16 ? 1 : 0) : r() < (w < 12 ? .75 : .4) ? 1 : 0;
    for (let j = 0; j < k; j++) {
      const back = r() < .14, t = (r() - .5) * 1.7, L = (4 + r() * 8.5) * z * (.55 + m) * (w < 12 ? 1.3 : 1) * (back ? .55 : 1), sg = back ? -1 : 1, ca = Math.cos(t), sa = Math.sin(t), d = [(N[0] * ca - N[1] * sa) * sg, (N[0] * sa + N[1] * ca) * sg];
      const o = [c[i][0] + N[0] * w * .4 * sg + (r() - .5) * 4, c[i][1] + N[1] * w * .4 * sg + (r() - .5) * 2], e = [o[0] + d[0] * L, o[1] + d[1] * L], h = .75 + r() * .7;
      P[(r() * 3) | 0] += `M${f1(o[0] - d[1] * h)} ${f1(o[1] + d[0] * h)}L${f1(e[0])} ${f1(e[1])}L${f1(o[0] + d[1] * h)} ${f1(o[1] - d[0] * h)}Z`;
      if (L > 7 && r() < .6) { const u = .45 + r() * .3, g = [o[0] + d[0] * L * u, o[1] + d[1] * L * u], v = r() < .5 ? .8 : -.8, x = [d[0] * Math.cos(v) - d[1] * Math.sin(v), d[0] * Math.sin(v) + d[1] * Math.cos(v)], M = L * .42; P[0] += `M${f1(g[0] - x[1] * .5)} ${f1(g[1] + x[0] * .5)}L${f1(g[0] + x[0] * M)} ${f1(g[1] + x[1] * M)}L${f1(g[0] + x[1] * .5)} ${f1(g[1] - x[0] * .5)}Z`; }
    }
  }
  HANDS.amp = .2; const W = c[0][2], warm = (p, o) => (lampAt(c[n >> 1]) > .04 ? `<path d="${p}" fill="url(#lampA)" opacity="${o}"/>` : "");
  const line = brush(ed, (t, i) => clamp(W * .3, 1.6, 4.4) * smooth(.12, .5, nz(i * .09 + 4))), s = `<path d="${line}" fill="${env.rime[1]}" opacity=".9"/>` + [2, 1, 0].map((k) => `<path d="${P[k]}" fill="${env.rime[k]}" opacity="${[.95, .85, .7][k]}"/>`).join("") + warm(line + P[0] + P[1], 1); HANDS.amp = 1; return s;
}

// ------------------------------------------------------------ growth: twigs fork, avoid each other and the forbidden zones
export class Grove {
  constructor(seed, forbid) { this.r = rng(seed); this.occ = []; this.forbid = forbid; this.twigs = []; this.n = seed * 100; }
  free(q, own, rad) { if (this.forbid(q[0] / 3, q[1] / 3)) return false; for (const o of this.occ) if (o[2] !== own && !(o[3] === own) && Math.abs(o[0] - q[0]) < rad && Math.abs(o[1] - q[1]) < rad && dist(o, q) < rad) return false; return true; }
  block(pts, idn) { for (const p of resample(pts, 9)) this.occ.push([p[0], p[1], idn, -1]); }
  // from [x,y] (units), heading a (rad), len px, w px; trop = heading it slowly turns to, tp = how strongly
  grow(from, a, len, w, lv, o = {}, parent = -1) {
    const r = this.r, me = ++this.n, seg = (o.seg ?? 11) * 3 * (lv ? .85 : 1), k = Math.max(2, Math.round(len * 3 / seg)), pts = [[from[0], from[1], w * 3]], kids = [], rad = (o.gap ?? 7) * 3;
    let sd = r() < .5 ? 1 : -1, zz = sd, x = from[0], y = from[1];
    const own = new Set([me, parent]);
    for (let i = 1; i <= k; i++) {
      const t = i / k; let h = a + zz * (.1 + r() * .1); zz = -zz;
      if (o.trop != null) { let d = o.trop - a; d = Math.atan2(Math.sin(d), Math.cos(d)); a += d * (o.tp ?? .08); }
      a += (r() - .5) * .16;
      const l = seg * (.8 + r() * .4), nx = x + Math.cos(h) * l, ny = y + Math.sin(h) * l;
      const ok = !this.forbid(nx / 3, ny / 3) && (i < 2 || this.occ.every((q) => own.has(q[2]) || dist(q, [nx, ny]) > rad * (lv ? .8 : 1)));
      if (!ok) { if (i < 2) return null; break; }
      x = nx; y = ny; pts.push([x, y, Math.max(2.1, w * 3 * (1 - t * .74))]);
      if (lv < (o.max ?? 2) && i < k && (i > 1 || lv)) { if (r() < (o.dens ?? .85)) { kids.push([i, sd]); sd = -sd; } else sd = r() < .5 ? sd : -sd; }
    }
    if (pts.length < 3) return null;
    const w9 = pts[0][2], m9 = pts.length - 1; pts.forEach((p, i) => { p[2] = Math.max(2.1, w9 * (1 - (i / m9) ** .8 * .8)); }); // taper over the length it really reached
    for (let i = 1; i < pts.length; i++) for (const q of resample([pts[i - 1], pts[i]], 8)) this.occ.push([q[0], q[1], me, parent]);
    const tw = { pts, lv, id: me, buds: [] }; this.twigs.push(tw); const used = new Set();
    for (const [i, s] of kids) {
      if (i >= pts.length - 1) continue; const q = pts[i], p = pts[i - 1], b = pts[i + 1], ha = Math.atan2(b[1] - p[1], b[0] - p[0]);
      const c = this.grow(q, ha + s * (.62 + r() * .3), len * (1 - i / k * .55) * (.42 + r() * .24), Math.max(.8, q[2] / 3 * .72), lv + 1, { ...o, trop: o.kidTrop ?? o.trop }, me); if (c) used.add(i);
    }
    for (let i = 1; i < pts.length - 1; i++) if (!used.has(i) && r() < .75) { const p = pts[i - 1], b = pts[i + 1], s = r() < .5 ? 1 : -1, ha = Math.atan2(b[1] - p[1], b[0] - p[0]) + s * .75; tw.buds.push([pts[i][0] + Math.cos(ha) * pts[i][2] * .3, pts[i][1] + Math.sin(ha) * pts[i][2] * .3, ha, 3.6 + r() * 1.6]); }
    const e = pts[pts.length - 1], p = pts[pts.length - 2]; tw.tip = [e[0], e[1], Math.atan2(e[1] - p[1], e[0] - p[0]), 4.4 + r() * 1.8];
    return tw;
  }
}
// snow stretches along a twig or limb. H in px
export function snowRuns(pts, H, r, o = {}) {
  const c = resample(spine(pts, 8), 4), out = [], per = (H * (o.long ?? 5)) * 3 / 4; let i = Math.floor(r() * per * .35 * (o.start ?? 1));
  while (i < c.length - 5) {
    const n = Math.max(6, Math.floor(per * (.45 + r() * 1.0))), j = Math.min(c.length - 1, i + n), a = c[i], b = c[j], flat = Math.abs(b[0] - a[0]) / (dist(a, b) || 1);
    if (flat > (o.steep ?? .7) && r() < (o.cover ?? .85)) out.push({ seg: c.slice(i, j + 1), H: H * (.7 + r() * .5) * lerp(.65, 1, smooth(.4, .9, flat)) * clamp((j - i) * 4 / (H * 3) / (o.full ?? 3.4), .3, 1) });
    i = j + Math.floor(per * (.08 + r() * (o.gapy ?? .4)));
  }
  return out;
}
export function paintGrove(env, twigs, o = {}) {
  const r = rng(o.seed ?? 5), H = o.H ?? [10.5, 7, 5]; let wood = "", bud = "", snow = "", caps = "", tips = ""; const parts = new Map();
  for (const t of twigs) {
    const was = [bud.length, caps.length], runs = [], done = (own) => parts.set(t.id, { wood: own, bud: bud.slice(was[0]), caps: caps.slice(was[1]), runs });
    // snow caught in the crotch where a twig forks off
    if (!o.frost && t.lv && r() < (o.crotch ?? .4) && Math.abs(t.pts[1][0] - t.pts[0][0]) > 9) { const [x, y, w] = t.pts[0], q = t.pts[1], h = 4 + w * .3 + r() * 2, sd = Math.sign(q[0] - x); caps += snowCap(env, x + sd * h * .7, y + (q[1] - y) * .2 - w * .35 - h * .25, h * (.95 + r() * .4), h * 1.05, t.id + 9, -sd * .2); }
    const over = o.over?.(t), own = paintTwig(env, t.pts, t.id, over ? 42 : 0); if (over) tips += own; else wood = own + wood;
    t.buds.forEach((b, i) => { bud += paintWBud(env, ...b, t.id + i, !o.frost && r() < .22); });
    bud += paintWBud(env, ...t.tip, t.id + 40, !o.frost && r() < .5);
    if (o.frost) { const s = rime(env, resample(spine(t.pts, 8), 4), t.id, t.lv ? .8 : 1); snow += s; runs.push({ svg: s, seg: t.pts, H: 0 }); done(own); continue; }
    snowRuns(t.pts, H[Math.min(t.lv, H.length - 1)], r, { cover: o.cover ?? .9, gapy: o.gapy ?? .35, long: o.long ?? 6, full: o.full, steep: t.lv ? .78 : .7 }).forEach((s, i) => { const one = snowOn(env, s.seg, s.H * 3, t.id * 3 + i); snow += one; runs.push({ svg: one, seg: s.seg, H: s.H }); });
    done(own);
  }
  return { wood, bud, snow: caps + snow, tips, parts };
}
