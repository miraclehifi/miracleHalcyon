// Limb, twigs, flower stems and buds
import { HANDS, rng, noise1, lerp, clamp, smooth, catmull, pathOf, brush, id } from "./lib.mjs";
const f1 = (n) => (Math.round(n * 100) / 100).toString();

export function spine(pts, step = 22) { // [x, y, width]
  const c = catmull(pts.map((p) => [p[0], p[1]]), false, step);
  return c.map((q, i) => { const t = i / step, k = Math.min(pts.length - 2, Math.floor(t)); return [q[0], q[1], lerp(pts[k][2], pts[k + 1][2], clamp(t - k))]; });
}
const frame = (sp) => sp.map((p, i) => {
  const a = sp[Math.max(0, i - 2)], b = sp[Math.min(sp.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  return { p, n };
});

// q in -1..1 runs from the lit side (up / right) to the shaded side
export function paintLimb(pts, o = {}) {
  const sp = spine(pts), fr = frame(sp), seed = o.seed ?? 1, r = rng(seed), nz = noise1(seed + 2), nz2 = noise1(seed + 3);
  // orient the normal so that +q always points to the shade (down / left)
  const mid = fr[fr.length >> 1].n, sgn = mid[1] * 1 - mid[0] * .5 > 0 ? 1 : -1;
  const n = fr.length, len = sp.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - sp[i - 1][0], p[1] - sp[i - 1][1]) : 0), 0);
  const at = (t, q) => {
    const x = clamp(t) * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i;
    const w = lerp(sp[i][2], sp[i + 1][2], f) / 2;
    return [lerp(sp[i][0], sp[i + 1][0], f) + sgn * fr[i].n[0] * w * q, lerp(sp[i][1], sp[i + 1][1], f) + sgn * fr[i].n[1] * w * q];
  };
  // angular, slightly knotty outline
  const m = Math.max(8, Math.round(len / 34)), up = [], lo = [];
  const calm = (t) => (o.calm && t > o.calm[0] && t < o.calm[1] ? .25 : 1);
  for (let k = 0; k <= m; k++) {
    const t = k / m;
    up.push(at(t, -1 - (nz(k * .9) - .4) * .3 * calm(t)));
    lo.push(at(clamp(t + .3 / m), 1 + (nz2(k * .8) - .4) * .42));
  }
  const soft = (a) => catmull(a, false, 6);
  const outline = [...soft(up), ...soft(lo).reverse()], d = pathOf(outline), cid = id("w");
  let s = `<defs><clipPath id="${cid}"><path d="${d}"/></clipPath></defs>`, g = "";
  g += `<path d="${d}" fill="#414c74"/>`;
  const quad = (t0, t1, q0, q1, j = .35) => {
    const J = () => (r() - .5) * j, T = (t1 - t0) * .22;
    return [at(t0 + r() * T, q0 + J()), at(lerp(t0, t1, .5), q0 + J()), at(t1 - r() * T, q0 + J()), at(t1 + r() * T, q1 + J()), at(lerp(t0, t1, .45), q1 + J()), at(t0 - r() * T, q1 + J())];
  };
  const step = 46 / len;
  // broad facets: slate on the lit side, deep navy underneath
  for (let t = 0; t < 1; t += step * (.6 + r() * .9)) {
    const l = step * (1 + r() * 1.6);
    g += `<path d="${pathOf(quad(t, t + l, -.95, -.1 + r() * .4))}" fill="${["#66779f", "#56658f", "#7687ad", "#4c5a86"][r() * 4 | 0]}" opacity="${f1(.5 + r() * .4)}"/>`;
    g += `<path d="${pathOf(quad(t + step * .4, t + l + step * .3, .2 + r() * .3, 1.4))}" fill="${["#2a3158", "#2f3761", "#353a66", "#3a3560"][r() * 4 | 0]}" opacity="${f1(.6 + r() * .35)}"/>`;
    if (r() < .55) g += `<path d="${pathOf(quad(t, t + l * .5, -.5 + r() * .5, .25 + r() * .4, .5))}" fill="${["#8b9bc0", "#5b5686", "#6f6a95"][r() * 3 | 0]}" opacity="${f1(.3 + r() * .35)}"/>`;
  }
  // dappled sunlight
  for (const [t0, t1, spot] of o.sun ?? []) {
    const a = t0, b = t1, z = (b - a);
    if (spot) {
      for (let i = 0; i < 5; i++) { const u = a + z * r(), q = -1.2 + r() * .5; g += `<path d="${pathOf(quad(u, u + z * (.25 + r() * .3), q, q + .5 + r() * .7, .5))}" fill="${["#a88f9f", "#d9b6a9", "#f3d6c4", "#fbe6d5", "#c7a5a4"][i]}" opacity="${i ? .92 : .7}"/>`; }
      continue;
    }
    g += `<path d="${pathOf(quad(a - z * .16, b + z * .14, -1.4, 1.1, .2))}" fill="#8d7c9c" opacity=".8" filter="url(#b3)"/>`;
    g += `<path d="${pathOf(quad(a, b, -1.4, .7, .5))}" fill="#b79aa3" opacity=".9"/>`;
    g += `<path d="${pathOf(quad(a + z * .05, b - z * .06, -1.4, .0, .6))}" fill="#e9c8b8" opacity=".92"/>`;
    const k = Math.max(3, Math.round(z * len / 30));
    for (let i = 0; i < k; i++) {
      const u = a + z * (i + r() * .7) / k;
      g += `<path d="${pathOf(quad(u, u + z / k * (.7 + r()), -1.1 + r() * .7, .1 + r() * .5, .5))}" fill="${["#fbe6d5", "#f7d9c4", "#dcb3a6", "#b795a0", "#fdeee0", "#e9b9a2"][r() * 6 | 0]}" opacity="${f1(.6 + r() * .4)}"/>`;
    }
  }
  // thin cool light on the upper edge, dry strokes along the grain
  g += `<path d="${brush(soft(up).map(([x, y]) => [x, y + 1.5]), (t) => 3.4 * smooth(.45, .8, nz(t * len / 40 + 3)))}" fill="#a9b7d6" opacity=".8"/>`;
  for (let k = 0; k < len / 26; k++) {
    const t = r(), l = (18 + r() * 46) / len, q = -.8 + r() * 1.5, ln = [];
    for (let j = 0; j <= 6; j++) ln.push(at(t + l * j / 6, q + (r() - .5) * .08));
    g += `<path d="${brush(ln, (v) => (.8 + 1 * nz(k)) * Math.sin(v * 3.14))}" fill="${r() < .5 ? "#262b50" : "#93a2c6"}" opacity=".45"/>`;
  }
  s += `<g clip-path="url(#${cid})">${g}</g>`;
  s += `<path d="${brush(soft(lo), (t) => 2.2 * smooth(.25, .6, nz2(t * len / 60)))}" fill="#23284c" opacity=".8"/>`;
  return s;
}

export function knot(x, y, s, rot = 0, seed = 1) {
  const r = rng(seed), p = (a) => a.map(([u, v]) => { const c = Math.cos(rot), k = Math.sin(rot); return [x + (u * c - v * k) * s, y + (u * k + v * c) * s]; });
  return `<path d="${pathOf(catmull(p([[-15, 6], [-11, -9], [-13, -19], [-4, -26], [8, -24], [10, -14], [15, -4], [17, 8]]), true, 6))}" fill="#343c66"/>` +
    `<path d="${pathOf(p([[2, -22], [8, -22], [8, -12], [12, -2], [5, 0], [3, -10]]))}" fill="#7f8fb6" opacity=".75"/>` +
    `<path d="${pathOf(p([[-10, -6], [-8, -18], [-3, -18], [-4, -4]]))}" fill="#252a4f" opacity="${f1(.6 + r() * .2)}"/>`;
}

// slender flower stem; c = two control points, lit = sunlit stretch
export function paintStem(a, b, c, o = {}) {
  HANDS.amp = .45;
  const pts = [], n = 40, w0 = o.w0 ?? 7, w1 = o.w1 ?? 5;
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * c[0][k] + 3 * u * t * t * c[1][k] + t * t * t * b[k])); }
  const W = (t) => lerp(w0, w1, t) + 5 * smooth(.12, 0, t) + (o.cup ?? 4) * smooth(.88, 1, t);
  let s = `<path d="${brush(pts, W)}" fill="#343a63"/>`;
  const off = pts.map(([x, y]) => [x + 1.2, y - .8]);
  s += `<path d="${brush(off.slice(4, 36), (t) => 2.2 * Math.sin(t * 3.14))}" fill="#7b87b2" opacity=".75"/>`;
  if (o.warm) s += `<path d="${brush(pts.slice(14, 34), (t) => 4.4 * Math.sin(t * 3.14))}" fill="#d9a9ab" opacity=".85"/>`;
  HANDS.amp = 1;
  return s;
}

// Bud: seat at (0,0), tip at (0,-h). light = side of the sun in its own space
export function paintBud(o = {}) {
  const h = o.h ?? 158, w = o.w ?? 50, sd = o.seed ?? 1, r = rng(sd), L = o.light ?? 1, defs = [];
  const egg = [[-8, 2], [-w * .56, -h * .09], [-w * .92, -h * .25], [-w * 1.0, -h * .43], [-w * .88, -h * .66], [-w * .55, -h * .88], [-w * .16, -h * .99], [w * .02, -h * 1.0], [w * .1, -h * .975, 1], [w * .4, -h * .92], [w * .8, -h * .7], [w * 1.01, -h * .45], [w * .94, -h * .25], [w * .55, -h * .085], [8, 2]];
  const d = pathOf(catmull(egg, true, 10)), c = id("k"), g1 = id("k");
  defs.push(`<clipPath id="${c}"><path d="${d}"/></clipPath>`);
  const pal = o.pal ?? ["#fbc6cd", "#f29ab4", "#dd7a9f"];
  defs.push(`<linearGradient id="${g1}" gradientUnits="userSpaceOnUse" x1="${w * .5 * L}" y1="${-h}" x2="${-w * .5 * L}" y2="0"><stop offset="0" stop-color="${pal[0]}"/><stop offset=".5" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[2]}"/></linearGradient>`);
  let g = `<path d="${d}" fill="url(#${g1})"/>`;
  const P = (a) => pathOf(catmull(a.map(([x, y, k]) => [x * w * L, y * h, k]), true, 8));
  // wrapped petals
  g += `<path d="${P([[-1.1, -.3], [-.9, -.8], [-.3, -1.05], [.02, -.86], [-.12, -.55], [-.42, -.22]])}" fill="#d9679a" opacity=".38" filter="url(#b1)"/>`;
  g += `<path d="${P([[-.05, -.9], [.25, -.62], [.2, -.32], [-.1, -.18], [-.3, -.4], [-.25, -.7]])}" fill="#f9b4c6" opacity=".7" filter="url(#b1)"/>`;
  g += `<path d="${P([[-.75, -.72], [-.55, -.86], [-.42, -.6], [-.6, -.36], [-.78, -.45]])}" fill="#f9c1d3" opacity=".6" filter="url(#b2)"/>`;
  // sunlit side
  g += `<path d="${P([[1.3, -.95], [.5, -1.1], [-.3, -1.06], [-.26, -.96], [.12, -.88], [.4, -.74, 1], [.44, -.6], [.62, -.46], [.66, -.33, 1], [.82, -.24], [1.3, -.2]])}" fill="${o.sun ?? "#fff3ea"}" opacity=".92" filter="url(#b1)"/>`;
  g += `<path d="${P([[-.35, -.7], [-.1, -.78], [.1, -.55], [.02, -.34], [-.2, -.4]])}" fill="#e77fa4" opacity=".4" filter="url(#b1)"/>`;
  g += `<path d="${P([[1.1, -.75], [.78, -.7], [.8, -.45], [1.1, -.35]])}" fill="#f9c7d4" opacity=".7" filter="url(#b3)"/>`;
  g += `<path d="${P([[.1, -1.05], [.12, -.93], [.4, -.86], [.62, -.92], [.3, -1.05]])}" fill="#fbd3b8" opacity=".6" filter="url(#b2)"/>`;
  // plum base laid in with dry dabs
  const nz = noise1(sd + 4), top = [];
  for (let k = 0; k <= 12; k++) { const x = -1.15 + 2.3 * k / 12; top.push([x, -.26 - .12 * nz(k * .8) - .05 * Math.abs(x)]); }
  g += `<path d="${P([...top, [1.2, .1], [-1.2, .1]])}" fill="#a04f7d" opacity=".7" filter="url(#b3)"/>`;
  g += `<path d="${P([...top.map(([x, y]) => [x, y + .12]), [1.2, .1], [-1.2, .1]])}" fill="#6d3a66" opacity=".6" filter="url(#b3)"/>`;
  // dabs: short, wide touches that follow the roundness; they thin out upwards
  for (let k = 0; k < 120; k++) {
    const x = -1 + 2 * r(), q = Math.pow(r(), 1.35), y = -.02 - .47 * q, a = (.12 + r() * .2) * (1.1 - q * .5), t = .014 + r() * .026, sag = .05;
    const Y = (u) => y + sag * (1 - u * u) + (r() - .5) * .012, pts = [];
    for (const u of [-1, -.4, .3, 1]) pts.push([x + a * u, Y(x + a * u) - t * (.4 + r())]);
    for (const u of [.9, .2, -.5, -.9]) pts.push([x + a * u, Y(x + a * u) + t * (.4 + r())]);
    const pal2 = q < .3 ? ["#4d2f5c", "#5d3763", "#7a4371", "#46305c"] : q < .65 ? ["#874a78", "#9c5784", "#b56a93", "#6f3f6c"] : ["#c9789f", "#d78cad", "#b76a94", "#f0b0c6"];
    g += `<path d="${pathOf(catmull(pts.map(([X, Z]) => [X * w, Z * h]), true, 5))}" fill="${pal2[r() * 4 | 0]}" opacity="${f1(.14 + r() * .24)}"/>`;
  }
  let s = `<defs>${defs.join("")}</defs>`;
  s += `<g clip-path="url(#${c})">${g}</g>`;
  // small sepal tips hugging the base
  s += `<path d="${pathOf(catmull([[-8, 3], [-w * .7, -h * .1], [-w * 1.03, -h * .3, 1], [-w * .72, -h * .2], [-w * .2, -h * .06]], true, 8))}" fill="#74406d" opacity=".75"/>`;
  s += `<path d="${pathOf(catmull([[8, 3], [w * .72, -h * .1], [w * 1.05, -h * .32, 1], [w * .7, -h * .19], [w * .2, -h * .06]], true, 8))}" fill="#a45c86" opacity=".8"/>`;
  s += `<path d="${pathOf(catmull([[-10, -2], [10, -2], [6, 12], [-6, 12]], true, 6))}" fill="#3b2f58"/>`;
  const ed = catmull(egg, false, 10), ne = noise1(sd + 9);
  s += `<path d="${brush(ed, (t, k) => .5 + 1.7 * smooth(.35, .8, ne(k * .09)))}" fill="#a55a7c" opacity=".7"/>`;
  return s;
}
