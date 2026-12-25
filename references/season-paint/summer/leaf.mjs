// A broad leaf painted the same way as the petals: outline in leaf space (u along the midrib, q across
// one half blade), bent and folded in 3D, projected, then laid in with clipped gouache patches.
import { D2R, rng, noise1, lerp, clamp, smooth, catmull, pathOf, brush, id, grad, blur } from "./lib.mjs";
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const p = hex(a), q = hex(b); return "#" + p.map((v, i) => Math.round(lerp(v, q[i], clamp(t))).toString(16).padStart(2, "0")).join(""); };
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const SUN = norm([.6, -.66, .45]); // upper right, a little towards the viewer

// g = colour from base to tip, edge = rim blush, deep = shadow colour, sun = [core, border] of a sunlit patch
export const TONES = {
  sun: { g: ["#a3d36c", "#8fca66", "#80c06c", "#a2d270"], edge: "#d2e873", deep: "#4fa277", sun: ["#fffde2", "#dff08f"], vein: "#e6f3bd", line: "#4c8b67" },
  mid: { g: ["#83bf80", "#6bb07c", "#5ca47e", "#7dbb80"], edge: "#a6d27c", deep: "#3f8a80", sun: ["#f8f9cc", "#c9e67e"], vein: "#cde7ae", line: "#397a66" },
  shade: { g: ["#74ad96", "#5c9e90", "#528f97", "#79b2a0"], edge: "#97caa2", deep: "#46789a", sun: ["#dcefb6", "#a9d392"], vein: "#a5cdbf", line: "#2f6269" },
  glow: { g: ["#c3de72", "#b6d966", "#a5d163", "#c9e174"], edge: "#e9ee92", deep: "#76b65e", sun: ["#fbf9c6", "#e4ee8c"], vein: "#8fc258", line: "#699a4d" },
  young: { g: ["#d3e588", "#c9e07c", "#bfdb7a", "#dfe99a"], edge: "#f0d7a0", deep: "#94c46c", sun: ["#fdfbd8", "#eaf2a4"], vein: "#f1f5c0", line: "#8aa35c" },
};
const blend = (A, B, t) => ({ g: A.g.map((c, i) => mix(c, B.g[i], t)), sun: A.sun.map((c, i) => mix(c, B.sun[i], t)), ...Object.fromEntries(["edge", "deep", "vein", "line"].map((k) => [k, mix(A[k], B[k], t)])) });

const FORMS = {
  oval: [[0, 0], [.03, .17], [.1, .47], [.21, .8], [.34, .98], [.47, 1], [.6, .87], [.72, .63], [.82, .37], [.9, .17], [.96, .055], [1, 0]],
  round: [[0, 0], [.025, .24], [.08, .57], [.18, .88], [.3, 1.05], [.44, 1.07], [.58, .93], [.71, .66], [.81, .37], [.89, .16], [.95, .05], [1, 0]],
  slim: [[0, 0], [.04, .14], [.12, .4], [.25, .72], [.4, .9], [.53, .85], [.66, .62], [.78, .35], [.87, .17], [.94, .06], [1, 0]],
};
const table = Object.fromEntries(Object.entries(FORMS).map(([k, v]) => {
  const c = catmull(v, false, 24), t = [];
  for (let i = 0, j = 0; i <= 200; i++) { const u = i / 200; while (j < c.length - 2 && c[j + 1][0] < u) j++; const f = clamp((u - c[j][0]) / (c[j + 1][0] - c[j][0] || 1)); t.push(Math.max(0, lerp(c[j][1], c[j + 1][1], f))); }
  return [k, t];
}));

// l: { L, W, a: direction on screen (deg, 90 = down), pitch: tip towards(+)/away(-) from viewer, roll: turn round the midrib,
//      ph0, ph1: bend of the midrib, fold: V angle of the blades, cup: droop of the blade edges, bend: sideways sweep, form, seed }
export function leafSpace(l) {
  const L = l.L ?? 300, W = l.W ?? L * .28, N = 60, ph0 = (l.ph0 ?? 20) * D2R, ph1 = (l.ph1 ?? -30) * D2R;
  const X = [0], Z = [0], ph = (u) => lerp(ph0, ph1, u);
  for (let i = 1; i <= N; i++) { const p = ph((i - .5) / N); X.push(X[i - 1] + Math.cos(p) * L / N); Z.push(Z[i - 1] + Math.sin(p) * L / N); }
  const T = table[l.form ?? "oval"], fold = (l.fold ?? 18) * D2R, cup = (l.cup ?? 30) * D2R || 1e-3, r1 = (l.roll ?? 0) * D2R, pt = (l.pitch ?? 0) * D2R, a = (l.a ?? 90) * D2R, sd = l.seed ?? 1;
  const width = (u) => { const x = clamp(u) * 200, i = Math.min(199, Math.floor(x)); return lerp(T[i], T[i + 1], x - i); };
  return { width, P3(u, v) {
    const s = v < 0 ? -1 : 1, q = Math.abs(v), x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i;
    const w = W * width(u) * (s < 0 ? 1.04 : .97), al = fold, be = fold - cup * q;
    const A = s * w * (Math.sin(al) - Math.sin(be)) / cup, B = w * (Math.cos(be) - Math.cos(al)) / cup + (l.wave ?? 7) * q * q * Math.sin(u * 13 + sd + s) * smooth(.05, .4, u) * smooth(1, .8, u);
    const p = ph(u);
    let X1 = lerp(X[i], X[i + 1], f) - Math.sin(p) * B, Z1 = lerp(Z[i], Z[i + 1], f) + Math.cos(p) * B, Y1 = A + (l.bend ?? 0) * L * u * u;
    let y = Y1 * Math.cos(r1) - Z1 * Math.sin(r1), z = Y1 * Math.sin(r1) + Z1 * Math.cos(r1);
    let x2 = X1 * Math.cos(pt) - z * Math.sin(pt), z2 = X1 * Math.sin(pt) + z * Math.cos(pt);
    const k = 1500 / (1500 - z2);
    return [(x2 * Math.cos(a) - y * Math.sin(a)) * k, (x2 * Math.sin(a) + y * Math.cos(a)) * k, z2];
  } };
}

export function prepareLeaf(l) {
  const sp = leafSpace(l), sd = (l.seed ?? 1) * 17, r = rng(sd + 3), teeth = l.teeth ?? 19, M = 96;
  const pieces = [];
  for (const s of [-1, 1]) {
    const nz = noise1(sd + 5 + s), nt = noise1(sd + 9 + s);
    const edgeQ = (u) => { const f = (u * teeth * (1 + .12 * Math.sin(u * 5)) + .3 * s) % 1, g = (f + 1) % 1; return 1 + (nz(u * 6) - .5) * .07 * smooth(.03, .2, u) + (l.jag ?? .05) * (.35 + nt(u * 9)) * (g < .8 ? g / .8 : (1 - g) / .2 - .15) * smooth(.06, .2, u); };
    // facing of the blade along u, split where it turns over
    const face = []; for (let i = 0; i <= 24; i++) { const u = clamp(i / 24, .02, .97), A = sp.P3(u, s * .1), B = sp.P3(Math.min(1, u + .02), s * .1), D = sp.P3(u, s * .75); face.push(Math.sign(((B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0])) * s) || 1); }
    const runs = []; for (let i = 0; i <= 24; i++) { const R = runs[runs.length - 1]; if (R && (R.f === face[i])) R.b = i; else runs.push({ a: i, b: i, f: face[i] }); }
    const keep = runs.filter((R) => R.b - R.a >= 3); if (!keep.length) keep.push(runs[0]);
    keep.forEach((R, k) => { const u0 = k ? (keep[k - 1].b + R.a) / 48 : 0, u1 = k < keep.length - 1 ? (R.b + keep[k + 1].a) / 48 : 1; pieces.push(piece(s, R.f, u0, u1)); });
    function piece(s, f, u0, u1) {
      const rib = [], edge = []; for (let i = 0; i <= M; i++) { const u = lerp(u0, u1, i / M); if (i % 4 === 0) rib.push([u, 0]); edge.push([u, s * edgeQ(u)]); }
      const uv = [...rib, ...edge.slice().reverse()], P = (u, v) => sp.P3(u, v).slice(0, 2);
      const um = lerp(u0, u1, .42), A = sp.P3(um, s * .35), B = sp.P3(um + .04, s * .35), D = sp.P3(um, s * .65), e1 = B.map((x, i) => x - A[i]), e2 = D.map((x, i) => x - A[i]);
      let n = norm([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]); if (n[2] < 0) n = n.map((x) => -x);
      let z = 0; for (const [u, v] of [[.2, .5], [.5, .6], [.8, .5]]) z += sp.P3(lerp(u0, u1, u), s * v)[2] / 3;
      const rib0 = sp.P3(um, 0)[2];
      return { s, f, u0, u1, P, uv, pts: uv.map(([u, v]) => P(u, v)), edgePts: edge.map(([u, v]) => P(u, v)), ribPts: rib.map(([u]) => P(u, 0)), n, lam: n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2], z: z + (rib0 - rib0) };
    }
  }
  pieces.sort((a, b) => a.z - b.z);
  return { l, pieces, r, sd, base: sp.P3(0, 0), P: (u, v) => sp.P3(u, v).slice(0, 2) };
}

const slant = (q, u) => (.13 * q + .15 * q * q) * (1 - .35 * u) * smooth(1.02, .72, u);
export function leafOutline(lf) { return lf.pieces.map((p) => p.pts); }

// over: outlines (in this leaf's space) of whatever lies between the leaf and the sun
export function paintLeaf(lf, over = []) {
  const { l, r, sd } = lf; let out = "";
  const LT = { c: .2 + r() * .55, w: .3 + r() * .4, m: (r() - .5) * .9, jump: (r() - .5) * .14, side: [0, 0, 1, -1][r() * 4 | 0], ...l.lt };
  lf.pieces.forEach((pc, ip) => {
    const { s, P, u0, u1, pts, lam, f } = pc, under = f < 0 !== !!l.flip, defs = [], o = [];
    // how the sun meets this half: from above, skimming, or through it
    const jit = (r() - .5) * .16, x = lam + jit + .13;
    let T = l.tone ? TONES[l.tone] : x > .45 ? blend(TONES.mid, TONES.sun, (x - .45) / .3) : x > .08 ? blend(TONES.shade, TONES.mid, (x - .08) / .37) : TONES.shade;
    if (l.glow) T = blend(T, TONES.glow, l.glow * (under || x < .55 ? 1 : .75));
    else if (under) T = blend(T, TONES.glow, .5);
    if (l.dim) T = blend(T, TONES.shade, l.dim);
    if (l.air) { const h = "#b5d6d0", A = (c) => mix(c, h, l.air); T = { ...T, g: T.g.map(A), sun: T.sun.map(A), edge: A(T.edge), deep: A(T.deep), vein: A(T.vein), line: A(T.line) }; }
    const cid = id("c"), d = pathOf(pts);
    defs.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath>`);
    const at = (c, q) => P(clamp(c + slant(q, c), 0, 1), s * q); // c runs along the midrib, lines of equal c follow the side veins
    const poly = (a, st = 7) => pathOf(catmull(a.map(([c, q, k]) => [...at(c, q), k]), true, st));
    const b0 = P(u0, s * .3), b1 = P(u1, s * .3), g0 = id("g");
    // 1 body
    defs.push(grad(g0, P(0, 0), P(1, 0), [[0, T.g[0]], [.32, T.g[1]], [.68, T.g[2]], [1, T.g[3]]]));
    o.push(`<path d="${d}" fill="url(#${g0})"/>`);
    // 2 colour drift: cool deep wash on one part, warm rim
    const w0 = r() * .5;
    o.push(`<path d="${poly([[w0 - .1, -.05], [w0 + .3, 0], [w0 + .42, .4], [w0 + .25, .75], [w0, .5]])}" fill="${T.deep}" opacity=".5"${blur(18)}/>`);
    o.push(`<path d="${poly([[.35, 1.2], [.2, .85], [.45, .7], [.7, .72], [.95, .5], [1, 1.2]])}" fill="${T.edge}" opacity=".55"${blur(12)}/>`);
    if (r() < .7) o.push(`<path d="${poly([[.0, 1.2], [.0, .6], [.18, .5], [.34, .8], [.3, 1.2]])}" fill="${l.glow ? "#f3e7a0" : "#a9b9e6"}" opacity="${l.glow ? .5 : .42}"${blur(12)}/>`);
    // 3 pillows between the side veins: crisp at the vein, melting forwards
    const nv = l.veins ?? 7, vein = [];
    for (let k = 0; k <= nv; k++) vein.push(.03 + .86 * Math.pow(k / nv, .93) + (r() - .5) * .025);
    for (let k = 0; k < nv; k++) {
      const a = vein[k], b = vein[k + 1], gid = id("g"), lite = r() < .5, m = .5, rev = r() < .35;
      const q1 = .8 + r() * .35, col = lite ? T.sun[1] : T.deep, op = (lite ? .3 : .36) * (.4 + r() * .8);
      defs.push(grad(gid, at(rev ? b : a, m), at(rev ? a : b, m), [[0, col, op], [1, col, 0]]));
      o.push(`<path d="${poly([[a, 0], [a, q1 * .5], [a, q1], [lerp(a, b, .5), q1 * 1.05], [b, q1 * .92], [b, q1 * .5], [b, 0]])}" fill="url(#${gid})"${blur(r() < .5 ? 1 : 2)}/>`);
    }
    // 4 shadows thrown by the leaves on top
    for (const q of over) o.push(`<path d="${pathOf(q)}" transform="translate(-13 17)" fill="${mix(T.deep, "#3d6a94", .3)}" opacity=".46"${blur(3)}/>`);
    // 5 sunlight, ends following the veins
    const amt = l.sun ?? (l.dim ? 0 : l.glow ? .75 : clamp((x + .02) * 1.6));
    if (amt > .12) {
      // shadow edges run straight across the leaf and jump a little at the fold; side veins bend them slightly
      const patches = [], w = LT.w * (.55 + .6 * amt), m = LT.m, jump = s * LT.jump, c0 = LT.c - w / 2 + jump, c1 = c0 + w, W = (q) => m * s * q;
      const U = (c, q) => [c + W(q) - slant(q, .4) * .55 + (r() - .5) * .025, q];
      const q0 = LT.side && LT.side !== s ? .42 + r() * .2 : 0;
      patches.push([U(c0, q0), U(c0, lerp(q0, 1, .4)), U(c0 + .02, .8), U(c0, 1.35), U(c1, 1.35), U(c1 - .03, .85), [...U(c1 + .015, lerp(q0, 1, .45)), 1], U(c1 - .015, lerp(q0, 1, .4)), U(c1, q0)]);
      if (r() < .4) { const e = c1 + .06 + r() * .05; patches.push([U(e, .25), U(e + .01, .65), U(e + .02, 1.3), U(e + .11, 1.3), U(e + .09, .6), U(e + .05, .3)]); }
      for (const [k, pa] of patches.entries()) {
        const lp = poly(pa), gid = id("g"), g2 = id("g"), op = k ? .6 * amt + .35 : .6 + .38 * amt, flipF = r() < .5;
        const A = flipF ? at(c0, .75) : at(c1, .75), B = flipF ? at(c1 + .1, .3) : at(c0 - .1, .3);
        defs.push(grad(gid, A, B, [[0, T.sun[0], op], [.4, mix(T.sun[0], T.sun[1], .6), op * .95], [.7, T.sun[1], op * .75], [1, T.sun[1], op * .15]]));
        defs.push(grad(g2, A, B, [[0, T.edge, .7], [.5, T.edge, .5], [1, T.edge, 0]]));
        o.push(`<path d="${lp}" fill="none" stroke="url(#${g2})" stroke-width="13"${blur(3)}/><path d="${lp}" fill="url(#${gid})"${blur(1)}/>`);
        const lc = id("c"); defs.push(`<clipPath id="${lc}"><path d="${lp}"/></clipPath>`);
        let q = "";
        for (let j = 0; j < nv; j++) if (r() < .75) { const a = vein[j], b = lerp(a, vein[j + 1], .4 + r() * .3), g3 = id("g"); defs.push(grad(g3, at(a, .5), at(b, .5), [[0, T.g[0], .42], [1, T.g[0], 0]])); q += `<path d="${poly([[a, 0], [a, .55], [a, 1.2], [b, 1.2], [b, .55], [b, 0]])}" fill="url(#${g3})"${blur(1)}/>`; }
        q += `<path d="${poly([[.5, .9], [.6, .5], [.9, .4], [1, 1.2], [.5, 1.3]])}" fill="${l.glow ? "#f8e08e" : "#cfe4f2"}" opacity=".5"${blur(12)}/>`;
        o.push(`<g clip-path="url(#${lc})">${q}</g>`);
      }
    }
    // 6 the blade turns towards the midrib
    const gm = id("g"), pm = P(.45, 0), pq = P(.45, s * .3);
    const darkRib = pc.n[0] * SUN[0] + pc.n[1] * SUN[1] < .1;
    defs.push(grad(gm, pm, pq, [[0, T.deep, darkRib ? .5 : .26], [1, T.deep, 0]]));
    o.push(`<path d="${d}" fill="url(#${gm})"/>`);
    // 7 side veins: hair-thin, fading before they reach the edge
    const vc = noise1(sd + 71 + ip);
    for (let k = 0; k < nv; k++) {
      const e = .72 + r() * .24, ln = []; for (let j = 0; j <= 12; j++) ln.push(at(vein[k], e * j / 12));
      const op = (.1 + .5 * smooth(.25, .9, vc(k * 1.9))) * (under ? 1.25 : 1);
      o.push(`<path d="${brush(ln, (t) => lerp(2.1, .6, t) * smooth(1, .55, t) + .1)}" fill="${T.vein}" opacity="${op.toFixed(2)}"/>`);
      const ln2 = ln.map(([a, b]) => [a - 1.6, b + 2]);
      if (r() < .4) o.push(`<path d="${brush(ln2, (t) => lerp(2, .5, t) * smooth(.9, .5, t))}" fill="${T.line}" opacity="${(op * .45).toFixed(2)}"/>`);
    }
    // 8 thickness of the rim, contour that swells and vanishes
    const nl = noise1(sd + 31 + ip), nc = noise1(sd + 41 + ip), E = pc.edgePts;
    const c = P(lerp(u0, u1, .5), 0), inn = E.map(([a, b]) => { const dx = c[0] - a, dy = c[1] - b, h = Math.hypot(dx, dy) || 1; return [a + dx / h * 3, b + dy / h * 3]; });
    o.push(`<path d="${brush(inn, (t, k) => 2 * smooth(.6, .85, nl(k * .07)))}" fill="${T.sun[1]}" opacity=".45"/>`);
    const con = `<path d="${brush(E, (t, k) => (.5 + 1.3 * smooth(.4, .9, nc(k * .07))) * smooth(.3, .6, nl(k * .06 + 7)))}" fill="${T.line}" opacity=".8"/>`;
    out += `<defs>${defs.join("")}</defs><path d="${d}" fill="${T.g[1]}"/><g clip-path="url(#${cid})">${o.join("")}</g>${con}`;
    pc.T = T;
  });
  // 9 midrib over both halves, only where it is not hidden behind the nearer one
  const last = lf.pieces[lf.pieces.length - 1], T = last.T, rib = []; for (let i = 0; i <= 30; i++) rib.push(lf.P(i / 30 * .97, 0));
  out += `<path d="${brush(rib.map(([a, b]) => [a - 1.2, b + 1.6]), (t) => lerp(4, .5, t))}" fill="${T.line}" opacity=".4"/>`;
  out += `<path d="${brush(rib, (t) => lerp(4.4, .5, Math.pow(t, .7)))}" fill="${mix(T.vein, "#fbf8d8", .35)}" opacity=".88"/>`;
  return out;
}

// stalk from the twig to the leaf base, in the same space as the points given
export function paintStalk(a, b, dir, k = 1, o = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = [b[0] - Math.cos(dir) * l * .45, b[1] - Math.sin(dir) * l * .45], pts = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
  return `<path d="${brush(pts, (t) => k * (3.6 + 2.2 * smooth(.25, 0, t) + .4 * t))}" fill="${o.dark ?? "#4b6a6b"}"/><path d="${brush(pts.map(([x, y]) => [x + .7 * k, y - .7 * k]), (t) => k * 1.9 * smooth(0, .3, t))}" fill="${o.lit ?? "#bcd48c"}" opacity=".9"/>`;
}
