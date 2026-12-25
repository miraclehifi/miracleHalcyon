// loose elements for the falling-leaf animation: 500x500, transparent
import { resetIds } from "./lib.mjs"; import { prepareLeaf, paintLeaf, paintPetiole, paintSeed } from "./maple.mjs"; import { svgDoc, renderAll, sharp } from "./render.mjs";
const D = [
  { f: "leaf-crimson", x: 236, y: 226, rot: 62, n: 7, tone: "crimson", tilt: 20, az: 40, seed: 1 },
  { f: "leaf-vermilion", x: 262, y: 224, rot: 100, n: 7, tone: "vermilion", tilt: 36, az: 80, seed: 12, droop: .35 },
  { f: "leaf-gold", x: 240, y: 226, rot: 80, n: 7, tone: "gold", tilt: 24, az: 200, seed: 4 },
  { f: "leaf-orange-folded", x: 214, y: 216, rot: 60, n: 7, tone: "orange", tilt: 25, az: 0, fold: 52, seed: 5 },
];
const jobs = D.map(({ f, ...l }) => { resetIds(); const a = (l.rot + 176) * Math.PI / 180, h = [l.x, l.y], n = [l.x + Math.cos(a) * 178, l.y + Math.sin(a) * 178]; l.s = 2.35; l.sunOff = 12; return { f, body: paintPetiole(n, h, [(n[0] + h[0]) / 2 + 18, (n[1] + h[1]) / 2 - 8], 1.9, l.tone) + paintLeaf(prepareLeaf(l)) }; });
resetIds(); jobs.push({ f: "seed", body: paintSeed(250, 200, 3.2, 8, 3) });
const out = await renderAll(jobs.map((j) => ({ w: 500, h: 500, svg: svgDoc(500, 500, "0 0 500 500", j.body) })));
await Promise.all(out.map((b, i) => sharp(b).png({ compressionLevel: 9 }).toFile(jobs[i].f + ".png")));
await sharp({ create: { width: 2500, height: 1000, channels: 3, background: "#f3f1ec" } }).composite([{ input: { create: { width: 2500, height: 500, channels: 3, background: "#1c2233" } }, top: 500, left: 0 }, ...out.flatMap((b, i) => [{ input: b, left: i * 500, top: 0 }, { input: b, left: i * 500, top: 500 }])]).png().toFile("work/elements.png");
