// Painting toolkit: every petal is a hand-designed outline in petal space (u = along the
// petal, v = across it), bent over a small 3D cup and projected, then painted in clipped layers.
export const D2R = Math.PI / 180;
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function noise1(seed) {
  const r = rng(seed), g = Array.from({ length: 256 }, () => r());
  return (x) => {
    const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    return g[i & 255] * (1 - s) + g[(i + 1) & 255] * s;
  };
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const f1 = (n) => (Math.round(n * 100) / 100).toString();
let uid = 0;
export const id = (p = "i") => p + (uid++).toString(36);
export const resetIds = () => { uid = 0; };

// ---------------------------------------------------------------- curves
export function catmull(pts, closed = false, step = 10) {
  // pts: [x, y, corner?]; corners split the curve so that notches stay sharp
  const n = pts.length, out = [];
  const seg = closed ? n : n - 1;
  for (let i = 0; i < seg; i++) {
    const p1 = pts[i], p2 = pts[(i + 1) % n];
    let p0 = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    let p3 = closed ? pts[(i + 2) % n] : pts[Math.min(n - 1, i + 2)];
    if (p1[2]) p0 = p1;
    if (p2[2]) p3 = p2;
    const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < step; k++) {
      const t = lerp(t1, t2, k / step);
      const L = (a, b, ta, tb) => [0, 1].map((c) => ((tb - t) * a[c] + (t - ta) * b[c]) / (tb - ta));
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}
// Hand tremor: a small 2D turbulence displacement applied to every point (geometry, so edges stay crisp)
const lat = (() => { const r = rng(99); return Array.from({ length: 4096 }, () => r() * 2 - 1); })();
const n2 = (x, y, o) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
  const g = (p, q) => lat[((p + o) * 73 + (q + o) * 157 & 4095)];
  return lerp(lerp(g(i, j), g(i + 1, j), s), lerp(g(i, j + 1), g(i + 1, j + 1), s), t);
};
export const HANDS = { amp: 1 };
const tremor = ([x, y]) => [x + HANDS.amp * (3 * n2(x / 46, y / 46, 1) + .9 * n2(x / 13, y / 13, 5)), y + HANDS.amp * (3 * n2(x / 46, y / 46, 9) + .9 * n2(x / 13, y / 13, 17))];
export const pathOf = (pts, closed = true) => "M" + pts.map(tremor).map((p) => f1(p[0]) + " " + f1(p[1])).join("L") + (closed ? "Z" : "");

// A brush line of changing width, drawn as a filled shape
export function brush(pts, widthAt) {
  const n = pts.length, a = [], b = [];
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)];
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1;
    const w = widthAt(i / (n - 1), i) / 2;
    a.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
    b.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  return pathOf([...a, ...b.reverse()]);
}

// ---------------------------------------------------------------- petal outlines (u, v, sharp?)
export const SHAPES = {
  // full oval, small off-centre nick
  broad: [[0, -.06], [.06, -.17], [.17, -.47], [.31, -.8], [.46, -.98], [.61, -.99], [.75, -.84], [.87, -.57], [.955, -.29], [.985, -.13], [.957, -.055, 1], [.99, .02], [1.0, .13], [.965, .36], [.89, .62], [.77, .85], [.62, .99], [.46, .96], [.3, .74], [.16, .4], [.06, .15], [0, .06]],
  // fuller on one side, step-like nick on the shoulder
  shoulder: [[0, -.06], [.06, -.19], [.16, -.52], [.3, -.86], [.45, -1], [.6, -.97], [.735, -.8], [.8, -.68], [.822, -.6, 1], [.875, -.555], [.945, -.34], [.99, -.09], [1.0, .1], [.975, .25], [.957, .3, 1], [.955, .38], [.89, .62], [.77, .85], [.62, .98], [.45, .94], [.29, .7], [.15, .36], [.06, .14], [0, .06]],
  // two small teeth at the tip
  teeth: [[0, -.06], [.06, -.16], [.18, -.49], [.33, -.83], [.49, -1], [.64, -.97], [.78, -.76], [.89, -.47], [.95, -.27], [.94, -.21, 1], [.985, -.13], [1.005, -.05], [.975, .0, 1], [.99, .07], [.975, .25], [.91, .52], [.8, .79], [.65, .97], [.49, .97], [.33, .78], [.17, .43], [.06, .15], [0, .06]],
  // longer, with a soft point
  point: [[0, -.06], [.06, -.15], [.18, -.45], [.34, -.8], [.5, -.96], [.65, -.88], [.78, -.65], [.89, -.37], [.97, -.13], [1.012, .01], [1.012, .055], [.983, .11, 1], [.93, .33], [.82, .62], [.68, .87], [.52, .99], [.36, .86], [.2, .53], [.08, .2], [0, .06]],
  // wavy rim
  wavy: [[0, -.06], [.06, -.18], [.17, -.53], [.31, -.86], [.46, -1], [.6, -.96], [.73, -.83], [.83, -.68], [.905, -.46], [.955, -.29], [.95, -.2, 1], [.985, -.08], [.99, .08], [.955, .27], [.93, .4], [.87, .55], [.78, .79], [.65, .95], [.5, 1], [.34, .82], [.18, .47], [.07, .17], [0, .06]],
};

export const C = {
  contour: "#b97a74", contourSoft: "#d08c8c",
  white: "#fffdfa", warm: "#fff4e6",
  // [base, low, middle, tip] and edge colour of a petal in shade
  tones: {
    rose: { g: ["#fbd6d2", "#f8d9dd", "#f2c0cc", "#f0a2b6"], edge: "#f18ea2", deep: "#dfa3be" },
    salmon: { g: ["#fcd9d2", "#fbdcd7", "#f8c5c2", "#f7a9aa"], edge: "#f58f97", deep: "#eea6ae" },
    pale: { g: ["#fbdcd8", "#fbe6e6", "#f8dce4", "#f5bfcb"], edge: "#f5afba", deep: "#dcb8d4" },
    lav: { g: ["#fad6d6", "#f3dfe9", "#ecd6e8", "#f0b6cc"], edge: "#f09bb4", deep: "#d6b0d6" },
    back: { g: ["#fbe0c4", "#fbdccb", "#f8c3c2", "#f4abb1"], edge: "#f0959f", deep: "#eba0a8" },
  },
};

// ---------------------------------------------------------------- 3D cup
export function makeProjector(fl, p) {
  const L = p.L ?? 300, W = p.W ?? 145, th = (p.a + (fl.roll ?? 0)) * D2R;
  const ph0 = (p.phi0 ?? fl.phi0 ?? 45) * D2R, ph1 = (p.phi1 ?? fl.phi1 ?? 15) * D2R;
  const N = 60, R = [0], H = [0];
  for (let i = 1; i <= N * 1.2; i++) {
    const ph = lerp(ph0, ph1, smooth(0, 1.05, (i - .5) / N));
    R.push(R[i - 1] + Math.cos(ph) * L / N); H.push(H[i - 1] + Math.sin(ph) * L / N);
  }
  const e = [Math.cos(th), Math.sin(th), 0], t = [-Math.sin(th), Math.cos(th), 0];
  const tau = (fl.tilt ?? 30) * D2R, az = (fl.az ?? 90) * D2R;
  const ax = [Math.cos(az), Math.sin(az)];
  const cup = (p.cup ?? .22) * W, tw = (p.twist ?? 0) * D2R, side = (p.bend ?? 0) * L;
  const r0 = p.r0 ?? 10, sc = fl.scale ?? 1;
  const proj3 = (X, Y, Z) => {
    const al = X * ax[0] + Y * ax[1], pe = -X * ax[1] + Y * ax[0];
    const al2 = al * Math.cos(tau) + Z * Math.sin(tau), z2 = -al * Math.sin(tau) + Z * Math.cos(tau);
    const k = sc * 1500 / (1500 - z2);
    return [(al2 * ax[0] - pe * ax[1]) * k, (al2 * ax[1] + pe * ax[0]) * k];
  };
  const P = (u, v) => {
    const uu = clamp(u, 0, 1.18) * N, i = Math.floor(uu), f = uu - i;
    const r = r0 + lerp(R[i], R[i + 1] ?? R[i], f), h = lerp(H[i], H[i + 1] ?? H[i], f);
    const ph = lerp(ph0, ph1, smooth(0, 1.05, u));
    const nr = -Math.sin(ph), nz = Math.cos(ph);
    const twu = tw * smooth(.05, .9, u);
    const vt = v * W * Math.cos(twu) + side * u * u;
    const vn = v * W * Math.sin(twu) + cup * v * v * smooth(0, .5, u) + (p.ripple ?? 5) * Math.sin(v * 5 + (p.seed ?? 1) * 1.7) * smooth(.4, 1, u);
    return proj3(e[0] * (r + nr * vn) + t[0] * vt, e[1] * (r + nr * vn) + t[1] * vt, h + nz * vn);
  };
  P.proj3 = proj3;
  return P;
}

// ---------------------------------------------------------------- one petal
export const grad = (idn, a, b, stops) =>
  `<linearGradient id="${idn}" gradientUnits="userSpaceOnUse" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}">` +
  stops.map(([o, c, al = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${al}"/>`).join("") + `</linearGradient>`;

export const FILTERS = [1, 2, 3, 5, 8, 12, 18, 26, 40].map((b) =>
  `<filter id="b${b}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${b}"/></filter>`).join("");
export const blur = (b) => (b ? ` filter="url(#b${b})"` : "");

export function preparePetal(fl, p, i) {
  const P = makeProjector(fl, p);
  const seed = (fl.seed ?? 1) * 100 + i * 7 + (p.seed ?? 0);
  const uv = catmull(SHAPES[p.s ?? "broad"].map(([u, v, c]) => [u, (p.flip ? -v : v) * (1 + .13 * smooth(.58, .82, u)), c]), false, 9);
  const sharp = SHAPES[p.s ?? "broad"].map((q, k) => (q[2] ? k * 9 : -99)).filter((k) => k >= 0);
  for (let it = 0; it < 26; it++) for (let k = 1; k < uv.length - 1; k++) {
    const m = Math.min(...sharp.map((q) => Math.abs(q - k))); if (m < 5 || uv[k][0] < .05) continue;
    for (const c of [0, 1]) uv[k][c] = uv[k][c] * .4 + (uv[k - 1][c] + uv[k + 1][c]) * .3;
  }
  const nz = noise1(seed + 5), nz2 = noise1(seed + 6);
  // hand-made wobble on the outline
  const uvw = uv.map(([u, v], k) => {
    const w = smooth(.12, .5, u);
    return [u + (nz(k * .13) - .5) * .016 * w, v * (1 + (nz2(k * .11) - .5) * .05 * w)];
  });
  return { P, uv: uvw, pts: uvw.map(([u, v]) => P(u, v)), seed, p };
}

export function paintPetal(fl, pet, over) {
  const { P, uv, pts, seed, p } = pet, r = rng(seed + 11);
  const T = C.tones[p.tone ?? fl.tone ?? "rose"];
  const defs = [], o = [], cid = id("c"), d = pathOf(pts);
  defs.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath>`);
  const poly = (uvp, step = 8) => pathOf(catmull(uvp.map(([u, v, c]) => [...P(u, v), c]), true, step));
  const b0 = P(0, 0), b1 = P(1, 0);
  // 1. body colour along the petal
  const g0 = id("g");
  defs.push(grad(g0, b0, b1, [[0, T.g[0]], [.28, T.g[1]], [.66, T.g[2]], [1, T.g[3]]]));
  o.push(`<path d="${d}" fill="url(#${g0})"/>`);
  // 2. blush following the outer rim, uneven
  const rim = uv.filter(([u]) => u > .42), nr = noise1(seed + 21);
  const inner = rim.map(([u, v], k) => {
    const w = .05 + .2 * nr(k * .07) * smooth(.42, .8, u);
    return [u - w * smooth(.6, 1, u) * 1.1, v * (1 - w * 1.1)];
  }).reverse();
  o.push(`<path d="${pathOf([...rim, ...inner].map(([u, v]) => P(u, v)))}" fill="${T.edge}" opacity="${p.blush ?? .42}"${blur(18)}/>`);
  // 3. soft inner lights and colour drift
  const s1 = r() < .5 ? -1 : 1;
  o.push(`<path d="${poly([[.2, -.12], [.45, -.5 + .2 * s1], [.72, -.3 + .25 * s1], [.74, .2 + .2 * s1], [.45, .45 + .1 * s1], [.2, .14]])}" fill="#fff" opacity="${p.inner ?? .34}"${blur(26)}/>`);
  o.push(`<path d="${poly([[.35, -.2 * s1], [.6, -.35 * s1], [.95, -.75 * s1], [.7, -1.1 * s1], [.4, -.8 * s1]])}" fill="${T.deep}" opacity=".3"${blur(18)}/>`);
  for (const c of p.wash ?? []) o.push(`<path d="${poly(c.pts)}" fill="${c.c}" opacity="${c.o ?? .5}"${blur(c.b ?? 26)}/>`);
  // 4. translucent brush facets: one clean side, the other melting away
  const nf = p.facets ?? 5;
  for (let k = 0; k < nf; k++) {
    const v0 = lerp(-.8, .8, (k + r() * .8) / nf), w = .16 + r() * .3, u0 = .16 + r() * .22, u1 = .6 + r() * .42;
    const sd = r() < .5 ? -1 : 1, light = r() < .45;
    const gid = id("g"), m = (u0 + u1) / 2;
    defs.push(grad(gid, P(m, v0), P(m, v0 + sd * w), [[0, light ? "#fff" : T.deep, light ? .26 : .34], [1, light ? "#fff" : T.deep, 0]]));
    const e = (u, q) => [u, (v0 + (r() - .5) * .04) * smooth(-.1, .75, u) * 1.05 + sd * q];
    o.push(`<path d="${poly([e(u0, 0), e(lerp(u0, u1, .35), 0), e(lerp(u0, u1, .7), 0), e(u1, .01), e(u1 + .05, w * .5), e(u1 - .04, w), e(m, w), e(u0 + .04, w * .5)])}" fill="url(#${gid})"${blur(r() < .6 ? 1 : 3)}/>`);
  }
  // 5. shadow thrown by the petals lying on top
  for (const q of over) o.push(`<path d="${pathOf(q.pts)}" transform="translate(-5 9)" fill="#dc8296" opacity=".34"${blur(12)}/>`);
  // 6. sunlight: crisp edge on one side, melting into the shade on the other
  for (const l of p.light ?? []) {
    const lp = poly(l.pts, 8), gid = id("g"), [fa, fb] = l.fade ?? [[1, 0], [.2, 0]];
    const col = l.c ?? C.white, op = l.o ?? .96;
    defs.push(grad(gid, P(...fa), P(...fb), [[0, col, op], [l.hold ?? .55, col, op * .92], [1, col, 0]]));
    // the skin glows warmer right beside the sunlit patch
    const g2 = id("g");
    defs.push(grad(g2, P(...fa), P(...fb), [[0, T.edge, .5], [l.hold ?? .55, T.edge, .4], [1, T.edge, 0]]));
    o.push(`<path d="${lp}" fill="none" stroke="url(#${g2})" stroke-width="16"${blur(5)}/>`);
    o.push(`<path d="${lp}" fill="url(#${gid})"${blur(l.b ?? 2)}/>`);
    const lc = id("c"), s2 = r() < .5 ? -1 : 1;
    defs.push(`<clipPath id="${lc}"><path d="${lp}"/></clipPath>`);
    let q = `<path d="${poly([[.62, -1.15 * s2], [.8, -.7 * s2], [1.0, -.35 * s2], [1.2, -.4 * s2], [1.1, -1.4 * s2]])}" fill="#e6dbf5" opacity="${l.lav ?? .5}"${blur(18)}/>`;
    q += `<path d="${poly([[.78, .05 * s2], [.86, .5 * s2], [.7, .8 * s2], [.6, 1.2 * s2], [1.1, 1.3 * s2], [1.2, .1 * s2]])}" fill="#f9c3cd" opacity="${l.pk ?? .34}"${blur(18)}/>`;
    q += `<path d="${poly([[.15, -.1], [.38, -.34 * s2], [.52, .02], [.4, .3 * s2]])}" fill="#fcd9c4" opacity="${l.pe ?? .6}"${blur(18)}/>`;
    for (let k = 0; k < 3; k++) { const v = -.6 + k * .55 + r() * .25, w = .1 + r() * .12, ue = .75 + r() * .2; q += `<path d="${poly([[.2, v * .4], [.5, v * .85], [ue, v], [ue + .03, v + w], [.55, v * .85 + w]])}" fill="${k % 2 ? "#f6cdd8" : "#ebddf2"}" opacity=".22"${blur(3)}/>`; }
    o.push(`<g clip-path="url(#${lc})">${q}</g>`);
  }
  for (const l of p.tint ?? []) o.push(`<path d="${poly(l.pts)}" fill="${l.c}" opacity="${l.o ?? .4}"${blur(l.b ?? 12)}/>`);
  // 7. warm glow at the seat
  const gg = id("g");
  const bb = P(.34, 0), gr = Math.max(46, Math.hypot(bb[0] - b0[0], bb[1] - b0[1]) * 1.05);
  defs.push(`<radialGradient id="${gg}" gradientUnits="userSpaceOnUse" cx="${f1(b0[0])}" cy="${f1(b0[1])}" r="${f1(gr)}"><stop offset="0" stop-color="${p.back ? "#f3c79c" : "#f58f8c"}" stop-opacity="${p.glow ?? .8}"/><stop offset=".45" stop-color="${p.back ? "#f8d2ae" : "#f8a9a4"}" stop-opacity="${(p.glow ?? .8) * .42}"/><stop offset="1" stop-color="#fbc0b8" stop-opacity="0"/></radialGradient>`);
  o.push(`<path d="${d}" fill="url(#${gg})"/>`);
  // 8. a few folds
  const folds = p.folds ?? [[-.42, .5], [.08, .34], [.36, .64]].filter(() => r() < .72);
  for (const [v, ue] of folds) {
    const us = .1 + r() * .08, line = [];
    for (let k = 0; k <= 16; k++) { const u = lerp(us, ue, k / 16); line.push(P(u, v * Math.pow(smooth(-.05, .8, u), .9) + Math.sin(k * .22 + v * 9) * .02)); }
    o.push(`<path d="${brush(line, (t) => 2.1 * (1 - t) ** .8 * (t < .06 ? t / .06 : 1) + .25)}" fill="#cf7f84" opacity=".42"/>`);
  }
  // 9. thickness of the petal: a pale line just inside parts of the rim
  const nl = noise1(seed + 31), M = pts.length;
  const inn = pts.map((q, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(M - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const s = area(pts) > 0 ? 1 : -1;
    return [q[0] - s * (b[1] - a[1]) / l * 3.4, q[1] + s * (b[0] - a[0]) / l * 3.4];
  });
  o.push(`<path d="${brush(inn, (t, k) => 2.2 * smooth(.62, .85, nl(k * .055)) * smooth(.3, .5, uv[k][0]))}" fill="#fff" opacity=".3"/>`);
  // 10. contour that swells and vanishes
  const nc = noise1(seed + 41), nc2 = noise1(seed + 43);
  const cw = (t, k) => (.6 + 1.5 * smooth(.4, .9, nc(k * .06)) + .4 * nc2(k * .4)) * smooth(.22, .5, nc2(k * .05 + 9)) * (p.line ?? 1);
  const contour = `<path d="${brush(pts, cw)}" fill="${C.contour}" opacity=".82"/>`;
  return `<defs>${defs.join("")}</defs><g clip-path="url(#${cid})">${o.join("")}</g>${contour}`;
}
export function area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }

// ---------------------------------------------------------------- stamens
export function paintStamens(fl) {
  const P = makeProjector(fl, { a: 0 }), S = fl.stamens ?? {}, r = rng((fl.seed ?? 1) * 31 + 3);
  const n = S.n ?? 24, len = S.len ?? 122, spread = S.spread ?? 50, items = [];
  for (let k = 0; k < n; k++) {
    const th = (k * 137.5 + r() * 26) * D2R, q = Math.sqrt((k + .6) / n);
    const dev = spread * q * (.86 + r() * .25) * D2R, l = len * (.62 + r() * .46), it0 = (r() - .5) * .35;
    const pts = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14, a = dev * (.3 + 1.0 * t - .5 * t * t * t) + it0 * t * t;
      const rr = 7 + Math.sin(a) * l * t, z = 4 + Math.cos(a) * l * t;
      pts.push(P.proj3(Math.cos(th) * rr, Math.sin(th) * rr, z));
    }
    items.push({ pts, z: th, shade: r(), s: .8 + r() * .5 });
  }
  const back = [], front = [], tops = [];
  items.sort((a, b) => a.pts[14][1] - b.pts[14][1]);
  for (const it of items) {
    const col = it.shade < .4 ? "#ab9875" : it.shade < .75 ? "#c6b18c" : "#e0cfa9";
    const sh = it.pts.map((q) => [q[0] + 1.6, q[1] + 2]);
    back.push(`<path d="${brush(sh, (t) => 3 * smooth(.12, .4, t))}" fill="#c8787c" opacity=".28"/>`);
    front.push(`<path d="${brush(it.pts, (t) => lerp(4, 2, t) * smooth(0, .25, t))}" fill="${col}"/>`);
    front.push(`<path d="${brush(it.pts.slice(3), () => .7)}" fill="#fbf3dc" opacity=".6"/>`);
    // anther: two irregular lobes
    const [x, y] = it.pts[14], a = Math.atan2(y - it.pts[11][1], x - it.pts[11][0]) + (r() - .5) * 1.4, s = it.s * 5.6;
    const lobe = (cx, cy, rx, ry, c) => {
      const q = []; for (let j = 0; j < 8; j++) { const an = j / 8 * 6.283, m = .78 + r() * .42; const px = Math.cos(an) * rx * m, py = Math.sin(an) * ry * m; q.push([cx + px * Math.cos(a) - py * Math.sin(a), cy + px * Math.sin(a) + py * Math.cos(a)]); }
      return `<path d="${pathOf(catmull(q, true, 5))}" fill="${c}"/>`;
    };
    const nx = -Math.sin(a), ny = Math.cos(a), red = it.shade < .5 ? "#b34c47" : "#c25f55";
    tops.push(lobe(x + nx * s * .34, y + ny * s * .34, s * .86, s * .5, "#a2413f") + lobe(x - nx * s * .34, y - ny * s * .34, s * .8, s * .46, red) + (it.shade > .45 ? lobe(x, y, s * .3, s * .16, "#dc9a8a") : ""));
  }
  return `<g>${back.join("")}${front.join("")}${tops.join("")}</g>`;
}

export function paintSeat(fl) {
  // warm heart of the flower: small soft disc and short rays into the petals
  const P = makeProjector(fl, { a: 0 }), c = P.proj3(0, 0, 2), r = rng((fl.seed ?? 1) + 77);
  let s = `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="24" fill="#f4918a" opacity=".38"${blur(8)}/>`;
  for (let k = 0; k < 11; k++) {
    const th = (k / 11 + r() * .06) * 6.283, l = 34 + r() * 40, w = .09 + r() * .07;
    const q = [P.proj3(0, 0, 3), P.proj3(Math.cos(th - w) * l, Math.sin(th - w) * l, l * .6), P.proj3(Math.cos(th + w) * l, Math.sin(th + w) * l, l * .6)];
    s += `<path d="${pathOf(q)}" fill="#ee8583" opacity=".22"${blur(2)}/>`;
  }
  return s;
}

export function paintFlower(fl) {
  const pets = fl.petals.map((p, i) => preparePetal(fl, { ...p }, i));
  const heart = makeProjector(fl, { a: 0 }).proj3(0, 0, 0);
  const all = id("c"), seat = () => `<g clip-path="url(#${all})">${paintSeat(fl)}</g>` + paintStamens(fl);
  let s = `<defs><clipPath id="${all}">${pets.map((q) => `<path d="${pathOf(area(q.pts) < 0 ? [...q.pts].reverse() : q.pts)}"/>`).join("")}</clipPath></defs>` + (fl.back ? "" : `<circle ${(fl.tilt ?? 30) > 46 ? `clip-path="url(#${all})"` : ""} cx="${f1(heart[0])}" cy="${f1(heart[1])}" r="${(fl.tilt ?? 30) > 46 ? 12 : 24}" fill="#f3a09a"/>`), seated = false;
  pets.forEach((pt, i) => {
    if (!fl.back && !seated && (pt.p.front || i === pets.length)) { s += seat(); seated = true; }
    s += paintPetal(fl, pt, pets.slice(i + 1));
    if (pt.p.after) s += pt.p.after;
  });
  if (!fl.back && !seated) s += seat();
  if (fl.back) s += paintCalyx(fl);
  else if ((fl.tilt ?? 30) > 46) s = paintCalyx(fl, "far") + s + paintCalyx(fl, "near");
  return s;
}

export function paintCalyx(fl, part = "all") {
  const P = makeProjector(fl, { a: 0 });
  const r = rng(fl.seed + 5);
  const seat = [], n = 5;
  let s = "";
  for (let k = 0; k < n; k++) {
    const th = (k * 72 + 30 + (fl.roll ?? 0)) * D2R, l = 50 + r() * 12;
    const near = Math.cos(th - (fl.az ?? 90) * D2R) * Math.sin((fl.tilt ?? 30) * D2R) < .12;
    if ((part === "near" && !near) || (part === "far" && near)) continue;
    const e = (rr, w, z) => P.proj3(Math.cos(th + w) * rr, Math.sin(th + w) * rr, z);
    const q = [e(10, -1, -6), e(l * .6, -.42, 8), [...e(l, 0, 24), 1], e(l * .6, .42, 8), e(10, 1, -6)];
    s += `<path d="${pathOf(catmull(q, true, 8))}" fill="${["#4a3052", "#6b3a50", "#3a3156", "#7d4552", "#443459"][k]}"/>`;
  }
  if (part === "far") return s;
  // tube that joins the stem
  const a = P.proj3(0, 0, 0), b = P.proj3(0, 0, -78), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const at = (t, w) => [a[0] + dx * t + nx * w, a[1] + dy * t + ny * w];
  s += `<path d="${pathOf(catmull([at(-.12, -20), at(.3, -19), at(.8, -10), at(1, -5), at(1, 5), at(.8, 10), at(.3, 19), at(-.12, 20)], true, 8))}" fill="#3b3259"/>`;
  s += `<path d="${pathOf(catmull([at(-.05, 5), at(.3, 7), at(.8, 3), at(.8, 8), at(.3, 16), at(-.05, 17)], true, 8))}" fill="#8b5260" opacity=".85"/>`;
  s += `<path d="${pathOf(catmull([at(0, -14), at(.3, -14), at(.7, -8), at(.5, -5), at(.1, -6)], true, 8))}" fill="#5a5f8d" opacity=".7"/>`;
  return s;
}
