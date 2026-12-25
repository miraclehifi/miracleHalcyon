// node scene.mjs [left|right] -> left.png right.png (2880x1638, transparent, haze included)
import { catmull, rng, lerp, pathOf, resetIds, id, D2R } from "./lib.mjs"; import { paintLimb, knot } from "./wood.mjs"; import { svgDoc, renderAll, sharp } from "./render.mjs";
import { prepareLeaf, paintLeaf, leafClip, paintPetiole, paintTwig, paintTipBud, paintSeed, PAL } from "./maple.mjs"; import { LEFT, RIGHT, HAZE, ZONE } from "./layout.mjs";
const K = 3, VB = `0 0 ${1440 * K} ${819 * K}`, W = 2880, H = 1638, k = (a) => a.map((v) => v * K);
const TONES = ["crimson", "crimson", "crimson", "vermilion", "vermilion", "vermilion", "orange", "orange", "gold"];
const HEARTS = []; // of the side being grown (page px)

function grow(tw) {
  const r = rng(tw.seed * 101 + 9), P = catmull(tw.p, false, 14), rear = tw.d ? .4 : 0, leaves = [];
  const at = (t) => { const x = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), f = x - i, a = P[i], b = P[i + 1]; return { p: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  const pick = () => TONES[(r() * (rear ? 6 : 9)) | 0], main = tw.tone ?? pick(), tone = () => (r() < .45 ? main : pick());
  const add = (n, dir, len, big) => {
    // pick, among a few attempts, the place that keeps hearts apart and stays in the allowed zone
    let best = null;
    for (let q = 0; q < 14; q++) {
      let a = dir + (r() - .5) * 1.1; a = Math.atan2(Math.sin(a) + .34, Math.cos(a)); const l = len * (.75 + r() * .55), x = n[0] + Math.cos(a) * l, y = n[1] + Math.sin(a) * l, s = (big ? 1.22 : 1.04) * (.82 + r() * .32) * (rear ? .92 : 1);
      const rot = Math.atan2(Math.sin(a) + .45, Math.cos(a)) / D2R + (r() - .5) * 40, R = s * 100 / K, cx = x + Math.cos(rot * D2R) * R * .5, cy = y + Math.sin(rot * D2R) * R * .5;
      const zone = ZONE(cx, cy, R * .8), near = Math.min(60, ...HEARTS.map((h) => Math.hypot(h[0] - cx, h[1] - cy) * (h[2] === rear ? 1 : 2.1)));
      const score = near - (zone ? 0 : 1000); if (!best || score > best.score) best = { score, near, x, y, s, rot, a, cx, cy };
    }
    if (best.score < (tw.gap ?? 15)) return false;
    HEARTS.push([best.cx, best.cy, rear]);
    const side = best.a, bend = (r() - .5) * .5, m = [(n[0] + best.x) / 2, (n[1] + best.y) / 2], d = Math.hypot(best.x - n[0], best.y - n[1]);
    const c = [m[0] - Math.sin(side) * d * bend, m[1] + Math.cos(side) * d * bend - d * .1], tn = tone();
    leaves.push({ rear, node: k(n), c: k(c), tone: tn, l: { x: best.x * K, y: best.y * K, s: best.s, rot: best.rot, n: r() < .72 ? 7 : 5, tone: tn, tilt: 8 + r() * 42, az: r() * 360, fold: r() < .24 ? 38 + r() * 24 : r() * 14, droop: .1 + r() * .4, curl: r() < .2 ? .05 : 0, seed: tw.seed * 50 + leaves.length + 3, rear } }); { const q = leaves[leaves.length - 1].l; if (q.fold > 20) q.tilt *= .5; } return true;
  };
  for (const t of tw.t) { const n = at(t); for (const sg of r() < .5 ? [-1, 1] : [1, -1]) add(n.p, n.a + sg * (.95 + r() * .4), 20 + r() * 10); }
  let tipped = false; if (tw.term) { const n = at(1); tipped = add(n.p, n.a, 17, 1); if (r() < .8) add(n.p, n.a + (r() < .5 ? -1 : 1) * 1, 20); }
  const e = at(.97), PK = P.map(k);
  return { rear, wood: paintTwig(PK, tw.w[0] * K * .7, tw.w[1] * K * .72, { seed: tw.seed, rear, joint: 1 }) + (tw.bud || !tipped ? paintTipBud(...k(at(1).p), e.a, .75, tw.seed) : ""), leaves };
}

function side(S) {
  resetIds(); HEARTS.length = 0;
  const order = [...S.twigs].sort((a, b) => (a.d ? 1 : 0) - (b.d ? 1 : 0)); // front ones choose their place first
  const G = order.map(grow), done = [];
  const leafSvg = (f) => {
    const L = prepareLeaf(f.l); let sh = "";
    const near = done.filter((d) => Math.hypot(d.l.x - f.l.x, d.l.y - f.l.y) < 230);
    if (near.length) { const c = id("q"); sh = `<defs><clipPath id="${c}">${near.map(leafClip).join("")}</clipPath></defs><g clip-path="url(#${c})"><g transform="translate(-9 14)" fill="#7a3a72" opacity=".36" filter="url(#b3)">${leafClip(L)}</g></g>`; }
    done.push(L); return sh + paintPetiole(f.node, [f.l.x, f.l.y], f.c, f.l.s, f.tone, f.rear) + paintLeaf(L);
  };
  // leaves standing in the shadow of others (sun comes from the upper right) turn cooler
  const fr = G.filter((g) => !g.rear).flatMap((g) => g.leaves);
  for (const f of fr) { const c = fr.filter((g) => { const dx = (g.l.x - f.l.x) / K, dy = (g.l.y - f.l.y) / K, along = dx * .67 - dy * .74, off = Math.abs(dx * .74 + dy * .67); return along > 10 && along < 58 && off < 26; }).length; f.l.gloom = Math.min(.24, c * .085); }
  const by = (a, b) => a.l.y - b.l.y || a.l.x - b.l.x;
  const rear = G.filter((g) => g.rear), front = G.filter((g) => !g.rear), all = (gs) => gs.flatMap((g) => g.leaves).sort(by).map(leafSvg).join("");
  const seeds = S.seeds.map(([x, y, rot, nx, ny], i) => paintPetiole(k([nx, ny]), k([x, y]), k([(x + nx) / 2 + 3, (y + ny) / 2 - 2]), .7, "crimson") + paintSeed(x * K, y * K, .95, rot, i + 3)).join("");
  const n = G.reduce((s, g) => s + g.leaves.length, 0); console.log("leaves", n);
  return rear.map((g) => g.wood).join("") + all(rear) + front.map((g) => g.wood).join("") + S.limbs.map((l) => paintLimb(l.pts.map(k), l)).join("") + S.knots.map(([x, y, r, s]) => knot(x * K, y * K, .6, r, s)).join("") + seeds + all(front);
}
function haze(list, seed) {
  resetIds(); const r = rng(seed); let o = "";
  for (const [x, y, rx, ry, n] of list) for (let i = 0; i < n * 1.7; i++) { const a = r() * 6.28, d = Math.pow(r(), .62), l = { x: (x + Math.cos(a) * d * rx) * K, y: (y + Math.sin(a) * d * ry) * K, s: .45 + r() * .75, rot: r() * 360, tone: TONES[(r() * 9) | 0], tilt: 20, seed: i + 1 }; const T = PAL[l.tone]; o += `<g fill="${r() < .5 ? T.lit : T.mid}">${leafClip(prepareLeaf(l))}</g>`; }
  return o;
}
const J = { left: [LEFT, HAZE.left, 7], right: [RIGHT, HAZE.right, 19] }, names = process.argv[2] ? [process.argv[2]] : Object.keys(J);
await Promise.all(names.map(async (n) => {
  const [S, hz, sd] = J[n], [b, h] = await renderAll([{ w: W, h: H, svg: svgDoc(W, H, VB, side(S)) }, { w: 720, h: 410, svg: svgDoc(720, 410, VB, haze(hz, sd)) }]);
  const soft = await sharp(await sharp(h).resize(W, H, { fit: "fill" }).png().toBuffer()).blur(18).ensureAlpha().linear([1, 1, 1, .5], [0, 0, 0, 0]).png().toBuffer();
  await sharp(soft).composite([{ input: b }]).png({ compressionLevel: 9 }).toFile(n + ".png");
}));
