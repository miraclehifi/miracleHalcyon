// Japanese maple leaf: 5-7 slender lobes, each folded along its midrib, bent in 3D, then painted
// in clear-edged patches. Everything is computed in final screen space so the sun (upper right)
// stays put however a leaf is turned.
import { HANDS, rng, noise1, lerp, clamp, smooth, catmull, pathOf, brush, id, D2R, area } from "./lib.mjs";
const f1 = (n) => (Math.round(n * 100) / 100).toString();
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const p = hex(a), q = hex(b); return "#" + p.map((v, i) => Math.round(lerp(v, q[i], clamp(t))).toString(16).padStart(2, "0")).join(""); };
export const PAL = {
  crimson: { sun: "#ffeedd", lit: "#f58a68", mid: "#dc4a3e", shade: "#b03a4e", deep: "#833559", tip: "#bd2a33", heart: "#ffa863", line: "#8c3844", vein: "#ffc7a4", lav: "#bd8bb2" },
  vermilion: { sun: "#fff1dc", lit: "#fca564", mid: "#ee6d38", shade: "#cc5149", deep: "#9c4262", tip: "#d8432c", heart: "#ffc87a", line: "#a04a3e", vein: "#ffd9ae", lav: "#c998ae" },
  orange: { sun: "#fff6de", lit: "#fdc67c", mid: "#f69c4c", shade: "#de7752", deep: "#b65f68", tip: "#e96a30", heart: "#ffde8c", line: "#ad6044", vein: "#ffe8bc", lav: "#d4a2a6" },
  gold: { sun: "#fffae0", lit: "#fbd880", mid: "#f2b750", shade: "#dc9054", deep: "#b97868", tip: "#ec8a3c", heart: "#ffecA0", line: "#a87040", vein: "#fff2c6", lav: "#d8aa9c" },
};
const SUN = (() => { const v = [.56, -.62, .55], l = Math.hypot(...v); return v.map((x) => x / l); })();
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const grad = (i, a, b, st) => `<linearGradient id="${i}" gradientUnits="userSpaceOnUse" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}">` + st.map(([o, c, al = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${f1(al)}"/>`).join("") + `</linearGradient>`;

// l: { x, y, s, rot, n: 5|7, tone, tilt, az, fold, droop, seed, rear }
export function prepareLeaf(l) {
  const r = rng(l.seed * 13 + 5), J = (a) => (r() - .5) * 2 * a, n = l.n ?? 7, R = 100;
  const base = n === 7 ? [[-128, .42], [-82, .74], [-39, .94], [0, 1.03], [40, .93], [83, .72], [129, .4]] : [[-108, .56], [-51, .9], [0, 1.05], [52, .88], [110, .54]];
  const lobes = base.map(([a, L], i) => ({ a: (a + J(5)) * D2R, L: L * R * (1 + J(.07)), bend: J(.2) + Math.sign(a) * -.06, W: (n === 7 ? .135 : .155) * R * (.5 + .5 * L) * (1 + J(.1)), droop: (l.droop ?? .25) * (.7 + r() * .7), i }));
  const tilt = (l.tilt ?? 25) * D2R, az = (l.az ?? 90) * D2R, rot = (l.rot ?? 0) * D2R, fold = (l.fold ?? 0) * D2R, vf = l.v ?? .8;
  const cr = Math.cos(rot), sr = Math.sin(rot), ax = [Math.cos(az), Math.sin(az)];
  const place = (X, Y, Z) => {
    // whole leaf folds along its centre line
    const y = Y * Math.cos(fold), z = Z + Math.abs(Y) * Math.sin(fold);
    let x1 = X * cr - y * sr, y1 = X * sr + y * cr, z1 = z;
    const al = x1 * ax[0] + y1 * ax[1], pe = -x1 * ax[1] + y1 * ax[0];
    const a2 = al * Math.cos(tilt) + z1 * Math.sin(tilt), z2 = -al * Math.sin(tilt) + z1 * Math.cos(tilt), k = l.s * 900 / (900 - z2);
    return [l.x + (a2 * ax[0] - pe * ax[1]) * k, l.y + (a2 * ax[1] + pe * ax[0]) * k, z2 * l.s];
  };
  for (const b of lobes) {
    const curl = l.curl ?? 0;
    b.P = (u, v) => { // u along the midrib, v in half-widths (geometry units of W)
      const th = b.a + b.bend * u * u, rr = b.L * u, w = v * b.W;
      const X = Math.cos(th) * rr - Math.sin(th) * w, Y = Math.sin(th) * rr + Math.cos(th) * w;
      const q = smooth(.05, .5, u);
      return place(X, Y, -b.droop * b.L * u * u * .9 + curl * b.L * Math.pow(Math.max(0, u - .55), 2) * 3 + vf * Math.abs(w) * q - 6 * q);
    };
  }
  // sinuses between neighbours
  const sinus = [];
  for (let i = 0; i < lobes.length - 1; i++) {
    const p = lobes[i], q = lobes[i + 1], a = (p.a + q.a) / 2, rr = Math.min(p.L, q.L) * (n === 7 ? .255 : .25) * (1 + J(.12));
    sinus.push(place(Math.cos(a) * rr, Math.sin(a) * rr, -4));
  }
  const seatA = place(-5, -4, 0), seatB = place(-5, 4, 0), heart = place(0, 0, 0);
  lobes.forEach((b, i) => {
    const e0 = b.P(.3, 0), e1 = b.P(1, 0), full = clamp((Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) / (b.L * .7 * l.s) - .35) / .4); // teeth fade on foreshortened lobes
    const sideOf = (sg) => {
      const o = [], tw = (k) => 1 + J(k), T = [.53, .67, .79];
      o.push([.33, .74 * tw(.08)], [.44, .98 * tw(.06)]);
      for (const t of T) {
        const u = t + J(.02), w = Math.pow(Math.max(0, 1 - (u - .3) / .72), .95) * 1.3;
        o.push([u, w * (1 + .08 * full), full > .3 ? 1 : 0]); o.push([u + .02, w * (1 - .1 * full)]);
      }
      o.push([.89, .2], [.96, .08]);
      return o.map(([u, w, c]) => [...b.P(u, sg * w), c]);
    };
    const left = i === 0 ? seatA : sinus[i - 1], right = i === lobes.length - 1 ? seatB : sinus[i];
    const A = [[left[0], left[1], 0, 1], ...sideOf(-1)], B = [[right[0], right[1], 0, 1], ...sideOf(1)], tip = [...b.P(1.04, 0), 1];
    const cv = (a) => catmull([...a, tip].map((p) => [p[0], p[1], p[3]]), false, 5);
    b.A = cv(A); b.B = cv(B); b.tip = tip;
    b.mid = Array.from({ length: 13 }, (_, k) => b.P(k / 12 * 1.04, 0).slice(0, 2));
    b.poly = [heart.slice(0, 2), ...b.A, ...[...b.B].reverse()];
    b.z = (b.P(.6, 0)[2] + b.P(.9, 0)[2]) / 2;
    b.half = [-1, 1].map((sg) => {
      const m0 = b.P(.35, 0), m1 = b.P(.8, 0), e = b.P(.5, sg);
      let nn = cross(sub(m1, m0), sub(e, m0)); const len = Math.hypot(...nn) || 1; nn = nn.map((v) => v / len * sg);
      const face = nn[2] > 0; if (!face) nn = nn.map((v) => -v);
      return { d: dot(nn, SUN), back: !face };
    });
  });
  const outline = lobes.flatMap((b) => [...b.A, ...[...b.B].reverse()]);
  return { l, lobes, heart, seat: heart, outline };
}

export const leafClip = (L) => L.lobes.map((b) => `<path d="${pathOf(area(b.poly) < 0 ? [...b.poly].reverse() : b.poly)}"/>`).join("");

export function paintLeaf(L, o = {}) {
  const { l, lobes, heart } = L, s = l.s, r = rng(l.seed * 7 + 3), defs = [], out = [], hx = heart.slice(0, 2);
  HANDS.amp = .22 * s;
  const cool = (l.rear ?? 0) + (l.gloom ?? 0), T = Object.fromEntries(Object.entries(PAL[l.tone]).map(([k, c]) => [k, mix(c, k === "sun" || k === "heart" ? "#f0a9a4" : l.tone === "gold" || l.tone === "orange" ? "#c25c58" : "#a05670", cool * (k === "sun" ? 1.1 : .8))]));
  const blur = (px) => { const b = [1, 2, 3, 5, 8, 12, 18].reduce((a, c) => (Math.abs(c - px * s) < Math.abs(a - px * s) ? c : a)); return ` filter="url(#b${b})"`; };
  const all = id("m"); defs.push(`<clipPath id="${all}">${leafClip(L)}</clipPath>`);
  // sunlit region: a broken diagonal shape thrown over the leaf, shared by all lobes
  const sunA = (l.sunA ?? -48 + (r() - .5) * 50) * D2R, sd = [Math.cos(sunA), Math.sin(sunA)], sp = [-sd[1], sd[0]], off = (l.sunOff ?? (r() - .66) * 34 - (l.gloom || l.rear ? 0 : 9) + (l.gloom ?? 0) * 150) * s;
  const Q = (a, p) => [hx[0] + sd[0] * (a * s + off) + sp[0] * p * s, hx[1] + sd[1] * (a * s + off) + sp[1] * p * s];
  const j = () => (r() - .5) * 22;
  const edge = [-140, -92, -58, -30, -6, 22, 50, 88, 140].map((p, k) => [...Q(4 + (k % 2 ? 13 : -11) + j(), p), k % 3 === 1 ? 1 : 0]);
  // a second small dapple that slipped through the leaves on the shaded side
  const da = 38 + r() * 22, dp = (r() < .5 ? -1 : 1) * (14 + r() * 34), dap = [[-15, -7], [-3, -12], [13, -8], [17, 3], [5, 8], [-6, 13], [-17, 5]].map(([a, p]) => [...Q(-da - off / s + a + j() * .2, dp + p * 1.1 + j() * .2), r() < .4 ? 1 : 0]);
  const sunPoly = pathOf([...catmull(edge, false, 6), Q(170, 150), Q(170, -150)]) + (l.rear ? "" : pathOf(catmull(dap, true, 5)));
  const sc = id("m"); defs.push(`<clipPath id="${sc}"><path d="${sunPoly}"/></clipPath>`);

  lobes.forEach((b) => { b.lav = r() < .5; });
  const warm = r();
  const order = [...lobes].sort((a, b) => a.z - b.z);
  // base: one skin so that no seam shows between lobes
  out.push(`<g fill="${T.mid}">${leafClip(L)}</g>`);
  for (const b of order) {
    const c = id("m"), d = pathOf(b.poly), g = [], tip = b.tip.slice(0, 2), at = (t) => [lerp(hx[0], tip[0], t), lerp(hx[1], tip[1], t)];
    defs.push(`<clipPath id="${c}"><path d="${d}"/></clipPath>`);
    const g0 = id("m"); defs.push(grad(g0, hx, tip, [[0, mix(T.heart, T.lit, .4 + .5 * warm)], [.26, mix(T.lit, T.mid, .4 * warm)], [.55, mix(T.lit, T.mid, .75)], [.8, T.mid], [1, T.tip]]));
    g.push(`<path d="${d}" fill="url(#${g0})"/>`);
    // two halves of the folded lobe; the one turned away sinks into rose-violet shade
    const M = b.mid;
    [b.A, b.B].forEach((E, k) => {
      const h = b.half[k], sh = smooth(.72, .18, h.d), li = smooth(.6, .95, h.d), hp = pathOf([hx, ...E, ...[...M].reverse()]);
      if (h.back) g.push(`<path d="${hp}" fill="${mix(T.lit, T.heart, .5)}" opacity=".5"/>`);
      if (sh > .04) { const q = id("m"); defs.push(grad(q, at(.1), at(1), [[0, T.shade, .1], [.3, T.shade, .62], [.66, T.shade, .8], [1, T.deep, .85]])); g.push(`<path d="${hp}" fill="url(#${q})" opacity="${f1(sh)}"/>`); }
      if (li > .04) { const q = id("m"); defs.push(grad(q, at(.15), at(.95), [[0, T.lit, .25], [.45, T.lit, .9], [1, T.lit, .15]])); g.push(`<path d="${hp}" fill="url(#${q})" opacity="${f1(li * .85)}"/>`); }
    });
    if (b.lav) g.push(`<path d="${pathOf(catmull([b.P(.3, -.9), b.P(.5, -.1), b.P(.72, .3), b.P(.8, 1), b.P(.45, 1.3)].map((p) => p.slice(0, 2)), true, 5))}" fill="${T.lav}" opacity=".6"${blur(6)}/>`);
    // brush facets running with the lobe, one crisp side
    for (let k = 0; k < 3; k++) {
      const v = -.7 + r() * 1.4, u0 = .25 + r() * .25, u1 = u0 + .25 + r() * .3, w = .3 + r() * .4, li = r() < .5;
      g.push(`<path d="${pathOf(catmull([b.P(u0, v * .6), b.P((u0 + u1) / 2, v), [...b.P(u1, v * .5).slice(0, 2), 1], b.P((u0 + u1) / 2, v + w), b.P(u0 + .05, v * .6 + w * .5)].map((p) => [p[0], p[1], p[2] === 1 && p.length === 3 ? 1 : 0]), true, 5))}" fill="${li ? T.lit : T.shade}" opacity="${li ? .4 : .26}"/>`);
    }
    // sunlight
    const g2 = id("m"); defs.push(grad(g2, Q(-10, 0), Q(105, 0), [[0, T.sun, .96], [.45, T.sun, .88], [.8, mix(T.sun, T.lit, .45), .72], [1, T.lit, .35]]));
    let q = `<path d="${sunPoly}" fill="url(#${g2})"${blur(.8)}/>`;
    [b.A, b.B].forEach((E, k) => { // folds stay readable inside the light
      const h = b.half[k], hp = pathOf([hx, ...E, ...[...M].reverse()]), sh = smooth(.74, .25, h.d);
      if (sh > .05) q += `<path d="${hp}" clip-path="url(#${sc})" fill="${mix(T.lit, T.mid, .2)}" opacity="${f1(sh * .46)}"/>`;
    });
    const g3 = id("m"); defs.push(grad(g3, at(.55), at(1.02), [[0, T.tip, 0], [.6, T.tip, .26], [1, T.tip, .72]]));
    q += `<path d="${d}" fill="url(#${g3})"/>`;
    g.push(q);
    // midrib: pale, tapering; the shaded side carries a thin dark companion
    const mm = catmull(M, false, 3);
    g.push(`<path d="${brush(mm.map(([x, y]) => [x - .9 * s, y + 1.1 * s]), (t) => 1.6 * s * (1 - t) ** .7)}" fill="${T.deep}" opacity=".22"/>`);
    g.push(`<path d="${brush(mm, (t) => (1.5 * (1 - t) ** .8 + .25) * s)}" fill="${T.vein}" opacity=".6"/><path clip-path="url(#${sc})" d="${brush(mm, (t) => (1.3 * (1 - t) ** .8 + .3) * s)}" fill="${T.mid}" opacity=".75"/>`);
    for (const u of [.34, .48, .62]) for (const sg of [-1, 1]) if (r() < .5) {
      const a = b.P(u, 0), e = b.P(u + .15, sg * .72), m = b.P(u + .09, sg * .3);
      g.push(`<path d="${brush(catmull([a, m, e].map((p) => p.slice(0, 2)), false, 5), (t) => 1.05 * s * (1 - t) + .15)}" fill="${r() < .5 ? T.vein : T.mid}" opacity=".32"/>`);
    }
    // overlap shadow where this lobe lies on top of another one
    if ((l.fold ?? 0) > 25) out.push(`<g clip-path="url(#${all})"><path d="${d}" transform="translate(${f1(-3 * s)} ${f1(5 * s)})" fill="${T.deep}" opacity=".35"${blur(2)}/></g>`);
    out.push(`<g clip-path="url(#${c})">${g.join("")}</g>`);
    // contour that swells and vanishes
    const nc = noise1(l.seed * 17 + b.i), ol = [...b.A, ...[...b.B].reverse()];
    out.push(`<path d="${brush(ol, (t, k) => (.2 + .8 * smooth(.35, .9, nc(k * .16))) * s * smooth(.3, .55, nc(k * .09 + 40)))}" fill="${T.line}" opacity=".62"/>`);
  }
  // light soaking through near the seat: uneven wedges between the ribs, not a disc
  let hw = ""; const glow = .3 + r() * .7;
  for (const b of order) { const u = .2 + r() * .24, v = .35 + r() * .5, q = (r() - .5) * .5; hw += `<path d="${pathOf(catmull([hx, b.P(u * .6, -v + q), [...b.P(u, q).slice(0, 2), 1], b.P(u * .7, v + q)].map((p) => [p[0], p[1], p.length === 3 && p[2] === 1 ? 1 : 0]), true, 5))}" fill="${T.heart}" opacity="${f1((.35 + r() * .5) * glow)}"/>`; }
  out.push(`<g clip-path="url(#${all})"><g${blur(1.6)}>${hw}</g></g>`);
  for (const b of order) out.push(`<path d="${brush(b.mid.slice(0, 6), (t) => (1.7 - .9 * t) * s)}" fill="${T.vein}" opacity=".5"/>`);
  if (o.shadow) out.push(o.shadow(all));
  HANDS.amp = 1;
  return `<defs>${defs.join("")}</defs>${out.join("")}`;
}

// petiole: long, thin, plum turning coral next to the leaf
export function paintPetiole(a, b, c, s, tone, rear = 0) {
  HANDS.amp = .3;
  const pts = [], n = 26; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([0, 1].map((k) => u * u * a[k] + 2 * u * t * c[k] + t * t * b[k])); }
  const g = id("p"), T = PAL[tone], w = Math.max(2.2, 3.2 * s), W = (t) => w * (1 + .5 * smooth(.14, 0, t) - .15 * t + .35 * smooth(.9, 1, t));
  let o = `<defs>${grad(g, a, b, [[0, mix("#3c3a63", "#7c6f98", rear)], [.45, mix("#7c3b60", "#8f6c93", rear)], [1, mix(T.shade, "#9a6a94", rear * .6)]])}</defs><path d="${brush(pts, W)}" fill="url(#${g})"/>`;
  o += `<path d="${brush(pts.slice(5, 24).map(([x, y]) => [x + .7, y - .6]), (t) => w * .42 * Math.sin(t * 3.14))}" fill="#f6b79f" opacity=".75"/>`;
  HANDS.amp = 1; return o;
}

// pair of winged seeds hanging from (x, y)
export function paintSeed(x, y, s, rot, seed = 1) {
  const r = rng(seed), defs = []; let o = ""; HANDS.amp = .2 * s;
  for (const sg of [-1, 1]) {
    const a = (rot + 90 + sg * (50 + r() * 14)) * D2R, c = Math.cos(a), k = Math.sin(a), P = ([u, v, q]) => { v *= -sg; return [x + (u * c - v * k) * s, y + (u * k + v * c) * s, q]; };
    const wing = catmull([[4, -4], [14, -6], [30, -9], [48, -12], [58, -6], [57, 3], [44, 8], [26, 7], [10, 5]].map(P), true, 6), d = pathOf(wing), id1 = id("s"), c1 = id("s");
    defs.push(grad(id1, P([4, 0]), P([58, 0]), [[0, "#b4486a"], [.35, "#e58272"], [1, "#fbd0a4"]]), `<clipPath id="${c1}"><path d="${d}"/></clipPath>`);
    o += `<path d="${d}" fill="url(#${id1})"/><g clip-path="url(#${c1})"><path d="${pathOf([[20, -2], [34, 0], [60, 2], [60, 12], [10, 12]].map(P))}" fill="${sg > 0 ? "#fff0d6" : "#b9567c"}" opacity="${sg > 0 ? .75 : .4}"/>`;
    for (let q = 0; q < 4; q++) o += `<path d="${brush([[10, -3], [30, -5 + q * 2.4], [54, -8 + q * 4]].map(P).map((p) => p.slice(0, 2)), () => .8 * s)}" fill="#a8455c" opacity=".4"/>`;
    o += `</g><path d="${brush(wing, (t) => (.2 + .6 * Math.abs(Math.sin(t * 7))) * s)}" fill="#a04a50" opacity=".5"/>`;
    o += `<path d="${pathOf(catmull([[-1, 0], [5, -6], [13, -5], [16, 0], [12, 5], [4, 5]].map(P), true, 6))}" fill="#87395f"/><path d="${pathOf(catmull([[5, -4], [11, -4], [12, -1], [6, -1]].map(P), true, 5))}" fill="#f0a288" opacity=".8"/>`;
  }
  HANDS.amp = 1; return `<defs>${defs.join("")}</defs>${o}`;
}

// slender twig: angular navy stroke, cool light on the sun side, a peach fleck here and there
export function paintTwig(P, w0, w1, o = {}) {
  HANDS.amp = .7; const r = rng(o.seed ?? 1), n = P.length, rear = o.rear ?? 0, k = r() * 6;
  const W = (t) => lerp(w0, w1, t) * (1 + .13 * Math.sin(t * 17 + k) + (o.joint ? .5 * smooth(.08, 0, t) : 0));
  let g = `<path d="${brush(P, W)}" fill="${mix("#363e69", "#7f7fa6", rear)}"/>`;
  const up = (d) => P.map(([x, y], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (nx * .56 - ny * .62 < 0) { nx = -nx; ny = -ny; } const w = W(i / (n - 1)) * d; return [x + nx * w, y + ny * w]; });
  const nz = noise1((o.seed ?? 1) + 60), len = P.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
  g += `<path d="${brush(up(.24), (t) => W(t) * .42 * smooth(.35, .6, nz(t * len / 60)))}" fill="${mix("#8392bb", "#a9a9c8", rear)}" opacity=".85"/>`;
  if (!rear) g += `<path d="${brush(up(.12), (t) => W(t) * .72 * smooth(.66, .78, nz(t * len / 75 + 30)))}" fill="#f0c6ae" opacity=".95"/>`;
  g += `<path d="${brush(up(-.3), (t) => W(t) * .3 * smooth(.3, .6, nz(t * len / 50 + 9)))}" fill="${mix("#22284e", "#66668f", rear)}" opacity=".8"/>`;
  HANDS.amp = 1; return g;
}
// winter bud pair at a bare tip
export function paintTipBud(x, y, a, s, seed) {
  const r = rng(seed); let g = "";
  for (const sg of [-1, 1]) { const b = a + sg * (.22 + r() * .12), l = (13 + r() * 4) * s, c = Math.cos(b), k = Math.sin(b), P = (u, v) => [x + (u * c - v * k) * l, y + (u * k + v * c) * l];
    g += `<path d="${pathOf(catmull([P(-.1, -.16), P(.4, -.3), [...P(1, 0), 1], P(.4, .3), P(-.1, .16)], true, 6))}" fill="#a8466a"/><path d="${pathOf(catmull([P(.05, -.1), P(.4, -.22), P(.85, -.03), P(.4, 0)], true, 6))}" fill="${sg > 0 ? "#f3a48c" : "#cf6d80"}"/>`; }
  return g;
}
