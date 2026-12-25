// 05 树荫会动的素材：node atlas.mjs → src/assets/season/summer/foliage-*.webp 与 src/components/reader/scene/painted/foliage-data.json
// 每一块一张图：枝干按原位置整块放，叶子逐片排开；数据里是枝条的骨架和每片叶子长在哪。坐标为设计稿像素（1440×819）
import { statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LEFT, RIGHT, KEEP } from "./layout.mjs";
import { catmull } from "./lib.mjs";
import { renderAll, sharp, svgDoc } from "./render.mjs";
import { compose, half, limbsOf, paintAll } from "./scene.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const K = 3, D = 1.7, PAD = 4, WIDTH = 1280, ART = at("specs/ui/images/season/");
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
const PARTS = [
  { name: "branch", art: half(0), keep: KEEP.right, wood: [1050, 80, 390, 410], extra: true },
  { name: "right", art: half(1), keep: KEEP.right, wood: [1100, 470, 340, 349] },
  { name: "left", art: LEFT, keep: KEEP.left, wood: [0, 90, 400, 729] },
];
const nearest = ([x, y], line) => {
  let best = { d: 1e9, u: 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], ex = line[i + 1][0] - ax, ey = line[i + 1][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))), d = Math.hypot(x - ax - ex * t, y - ay - ey * t);
    if (d < best.d) best = { d, u: (i + t) / (line.length - 1) };
  }
  return best;
};
const even = (pts, n) => { // 等距取 n+1 个点
  const c = catmull(pts, false, 20), at = [0];
  for (let i = 1; i < c.length; i++) at.push(at[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k) => { const s = (at.at(-1) * k) / n; let i = 1; while (i < at.length - 1 && at[i] < s) i++; const t = (s - at[i - 1]) / (at[i] - at[i - 1]); return [0, 1].map((j) => r1(c[i - 1][j] + (c[i][j] - c[i - 1][j]) * t)); });
};
const data = {}, jobs = [];
for (const part of PARTS) {
  const { rear, fore, L0, L1, all } = compose(part.art, part.keep), sprays = [...rear, ...fore];
  const limbs = part.art.limbs.map((l) => even(l.pts, 20)), twigs = sprays.map(({ sp }) => even(sp.pts, 7));
  const parents = twigs.map((line) => { const on = limbs.map((l, i) => ({ i, ...nearest(line[0], l) })).sort((a, b) => a.d - b.d)[0]; return on.d < 20 ? [-1 - on.i, r3(on.u)] : null; });
  twigs.forEach((line, k) => { // 长在别的小枝上
    if (parents[k]) return;
    const on = twigs.map((l, i) => ({ i, ...nearest(line[0], l) })).filter(({ i }) => i !== k && parents[i]?.[0] < 0).sort((a, b) => a.d - b.d)[0]; parents[k] = [on.i, r3(on.u)];
  });
  const [wx, wy, ww, wh] = part.wood, items = [];
  const list = [...L0.map((e) => [e, 0]), ...L1.map((e) => [e, 1])];
  for (const [e, front] of list) {
    const xs = e.world.flat().map((p) => p[0] / K).concat(e.p[0], e.base[0]), ys = e.world.flat().map((p) => p[1] / K).concat(e.p[1], e.base[1]);
    const box = [Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3];
    items.push({ e, front, box, w: Math.ceil((box[2] - box[0]) * D), h: Math.ceil((box[3] - box[1]) * D) });
  }
  const free = items.slice().sort((a, b) => b.h - a.h), W = Math.ceil(ww * D), H = Math.ceil(wh * D);
  let x = W + PAD, y = 0, row = 0; // 先填枝干右边，再往下
  const woodAt = [0, 0]; let below = false;
  for (const it of free) {
    if (x + it.w > WIDTH) { y += row + PAD; row = 0; if (!below && y + it.h > H) { below = true; y = Math.max(y, H + PAD); } x = below ? 0 : W + PAD; }
    if (!below && y + it.h > H) { below = true; y = H + PAD; x = 0; row = 0; }
    it.x = x; it.y = y; x += it.w + PAD; row = Math.max(row, it.h);
  }
  let height = Math.max(H, y + row) + PAD, extras = [];
  if (part.extra) { extras = [["kitten-shade", 1200, 270, 230, 50], ["kitten-limb-front", 1318, 288, 40, 28]].map(([file, ex, ey, ew, eh]) => { const it = { file, ex, ey, ew, eh, x: 0, y: height, w: Math.ceil(ew * D), h: Math.ceil(eh * D) }; return it; }); extras[1].x = extras[0].w + PAD; height += extras[0].h + PAD; }
  const place = (it, X, Y, body) => `<g transform="translate(${it[0]} ${it[1]}) scale(${D / K}) translate(${-X * K} ${-Y * K})">${body}</g>`;
  const svg = `<clipPath id="wood"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath><g clip-path="url(#wood)">${place(woodAt, wx, wy, rear.map((s) => s.twig).join("") + fore.map((s) => s.twig).join("") + limbsOf(part.art))}</g>` +
    items.map((it) => place([it.x, it.y], it.box[0], it.box[1], paintAll(null, all, [it.e]))).join("");
  jobs.push({ part, extras, height, job: { w: WIDTH, h: height, svg: svgDoc(WIDTH, height, `0 0 ${WIDTH} ${height}`, svg) } });
  const twigOf = new Map(sprays.flatMap((s, i) => s.leaves.map((e) => [e, i])));
  data[part.name] = {
    size: [WIDTH, height], scale: D, wood: [wx, wy], limbs,
    twigs: twigs.map((p, i) => ({ p, on: parents[i], front: i < rear.length ? 0 : 1 })),
    // 图集 x, y, 宽, 高 | 原位置 x, y | 叶柄根部 x, y | 朝向 | 所在小枝, 位置 | 前后
    leaves: items.map(({ e, front, box, x, y, w, h }) => [x, y, w, h, r1(box[0]), r1(box[1]), r1(e.p[0]), r1(e.p[1]), r3(e.a), twigOf.get(e), r3(e.t), front]),
    extras: extras.map(({ ex, ey, x, y, w, h }) => [x, y, w, h, ex, ey]),
  };
}
const images = await renderAll(jobs.map(({ job }) => job));
await Promise.all(jobs.map(async ({ part, extras }, i) => {
  const file = at(`src/assets/season/summer/foliage-${part.name}.webp`);
  const added = await Promise.all(extras.map(async ({ file, ex, ey, ew, eh, x, y, w, h }) => ({ left: x, top: y, input: file === "kitten-shade" ? await sharp(`${ART}${file}.png`).resize(w, h, { fit: "fill" }).png().toBuffer() : await sharp(await sharp(`${ART}${file}.png`).extract({ left: ex * 2, top: ey * 2, width: ew * 2, height: eh * 2 }).png().toBuffer()).resize(w, h, { fit: "fill" }).png().toBuffer() })));
  await sharp(await sharp(images[i]).composite(added).png().toBuffer()).webp({ quality: 78, alphaQuality: 85, effort: 6, smartSubsample: true }).toFile(file);
  console.log(part.name, data[part.name].size.join("×"), `${(statSync(file).size / 1024).toFixed(0)}KB`);
}));
writeFileSync(at("src/components/reader/scene/painted/foliage-data.json"), JSON.stringify(data));
