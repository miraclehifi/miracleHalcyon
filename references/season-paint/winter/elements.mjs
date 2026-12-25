// node elements.mjs -> loose pieces for animation, 500px, transparent, day light
import { resetIds } from "./lib.mjs"; import { svgDoc, renderAll, sharp } from "./render.mjs"; import { DAY as E, Grove, paintGrove, berries, snowCap, snowOn, paintWBud } from "./winter.mjs";
const D = Math.PI / 180, twig = (seed, len, w, a, tr, o = {}) => { const g = new Grove(seed, () => false); g.grow([0, 0], a * D, len, w, 0, { trop: tr * D, kidTrop: tr * D, max: 2, dens: .95, gap: 7, ...o }); const G = paintGrove(E, g.twigs, { seed }); return [G.wood + G.bud + G.snow, g]; };
const P = { "el-berries": () => berries(E, [0, 0], { seed: 4, n: 7, r: 15.6, len: 66, cap: [6, 3, 27, 14] }),
  "el-twig": () => twig(23, 66, 3.6, -28, -20)[0],
  "el-berry-twig": () => { const [s, g] = twig(41, 50, 3.4, 22, 30, { max: 1 }), n = g.twigs.find((t) => t.lv === 0).pts[2]; return s + berries(E, n, { seed: 9, n: 5, r: 4.8, len: 20, cap: [1, 1, 8, 4.6] }); },
  "el-snow-1": () => snowOn(E, [[0, 0, 2], [150, -20, 2], [300, 14, 2]], 92, 48, { bumps: 3, over: .3, noUnder: 1 }),
  "el-snow-2": () => snowOn(E, [[0, 0, 2], [90, 14, 2], [190, -4, 2]], 96, 22, { bumps: 2, over: .42, noUnder: 1 }) };
const names = Object.keys(P), jobs = names.map((n) => { resetIds(); return { w: 1500, h: 1500, svg: svgDoc(1500, 1500, n.includes("snow") ? "-100 -240 500 500" : n === "el-berries" ? "-300 -60 600 600" : "-250 -250 500 500", P[n]()) }; }), res = await renderAll(jobs);
for (let i = 0; i < res.length; i++) await sharp(await sharp(res[i]).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 2 }).png().toBuffer()).resize(480, 480, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).extend({ top: 10, bottom: 10, left: 10, right: 10, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(names[i] + ".png");
