// node build.mjs [branch|parts|all]  -> writes the PNG files next to this script. Deterministic.
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
import { paintFlower, paintPetal, preparePetal, resetIds, makeProjector } from "./lib.mjs";
import { FLOWERS, PETALS } from "./flowers.mjs";
import { paintLimb, paintStem, paintBud, knot } from "./wood.mjs";
import { svgDoc, renderAll, sharp } from "./render.mjs";
import { LIMBS, KNOTS, FLOWERS_ON_BRANCH, BUDS_ON_BRANCH } from "./composition.mjs";
const dir = path.dirname(fileURLToPath(import.meta.url)), out = (f) => path.join(dir, f), what = process.argv[2] ?? "all", t0 = Date.now();

function branchSvg() {
  resetIds();
  const flower = (p) => {
    const fl = FLOWERS[p.f], s = p.s;
    // where the stem meets the flower: a little behind its heart
    const h = makeProjector({ ...fl, roll: 0 }, { a: 0 }).proj3(0, 0, fl.back || (fl.tilt ?? 30) > 46 ? -74 : -34);
    const rot = (p.rot ?? 0) * Math.PI / 180, x = p.x + (h[0] * Math.cos(rot) - h[1] * Math.sin(rot)) * s, y = p.y + (h[0] * Math.sin(rot) + h[1] * Math.cos(rot)) * s;
    const st = paintStem(p.node, [x, y], p.c, { cup: fl.back ? 6 : 5, warm: p.warm });
    return { p, st, body: `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot ?? 0}) scale(${s})">${paintFlower(fl)}</g>` };
  };
  const bud = (b, i) => {
    const a = b.rot * Math.PI / 180;
    return paintStem(b.node, [b.x, b.y], b.c, { w0: 6, w1: 4, cup: 3, warm: b.warm }) +
      `<g transform="translate(${b.x} ${b.y}) rotate(${b.rot}) scale(${b.s})">${paintBud({ seed: 11 + i, light: Math.cos(a) * .9 - Math.sin(a) * -.5 > 0 ? 1 : -1, ...b })}</g>`;
  };
  const fs_ = FLOWERS_ON_BRANCH.map(flower), budsS = BUDS_ON_BRANCH.map(bud);
  const back = fs_.filter((f) => f.p.behind), front = fs_.filter((f) => !f.p.behind);
  let s = back.map((f) => (fs_ && FLOWERS[f.p.f].back ? f.body + f.st : f.st + f.body)).join("");
  s += BUDS_ON_BRANCH.map((b, i) => (b.front ? "" : budsS[i])).join("");
  s += front.map((f) => f.st).join("");
  s += LIMBS.map((l) => paintLimb(l.pts, l)).join("") + KNOTS.map((k) => knot(...k)).join("");
  s += BUDS_ON_BRANCH.map((b, i) => (b.front ? budsS[i] : "")).join("");
  s += front.map((f) => f.body).join("");
  return s;
}
// crop to the painting, then centre it on a square with a small margin
async function fit(buf, size) {
  const t = await sharp(buf).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 2 }).png().toBuffer();
  const inner = size - 28, r = await sharp(t).resize({ width: inner, height: inner, fit: "inside" }).png().toBuffer(), m = await sharp(r).metadata();
  const l = (size - m.width) >> 1, top = (size - m.height) >> 1;
  return sharp(r).extend({ left: l, right: size - m.width - l, top, bottom: size - m.height - top, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}
const jobs = [], names = [];
if (what !== "parts") { jobs.push({ w: 2400, h: 1400, svg: svgDoc(2400, 1400, "0 0 2400 1400", branchSvg()) }); names.push("branch.png"); }
const sizes = [];
if (what !== "branch") {
  const part = (name, body, size) => { jobs.push({ w: 1500, h: 1500, svg: svgDoc(1500, 1500, "-430 -430 860 860", body) }); names.push(name); sizes[jobs.length - 1] = size; };
  for (let i = 1; i <= 5; i++) part(`flower-${i}.png`, paintFlower(FLOWERS["f" + i]), 700);
  for (const [n, fl] of Object.entries(PETALS)) part(n + ".png", paintPetal(fl, preparePetal(fl, fl.petals[0], 0), []), 360);
  part("bud-1.png", `<g transform="translate(0 200) scale(2.4)">${paintBud({ seed: 11 })}</g>`, 360);
  part("bud-2.png", `<g transform="translate(-60 200) rotate(20) scale(2.4)">${paintBud({ seed: 12, w: 54, h: 142 })}</g>`, 360);
}
const res = await renderAll(jobs);
for (let i = 0; i < res.length; i++) {
  if (sizes[i]) res[i] = await fit(res[i], sizes[i]);
  await sharp(res[i]).png({ compressionLevel: 9 }).toFile(out(names[i]));
}
if (what !== "parts") {
  const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="720"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe3f3"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect width="1800" height="720" fill="url(#a)"/></svg>`;
  const b = await sharp(res[0]).resize({ width: 1200 }).png().toBuffer(), c = await sharp(res[0]).resize({ width: 560 }).png().toBuffer();
  await sharp(Buffer.from(sky)).composite([{ input: b, left: 0, top: 10 }, { input: c, left: 1220, top: 190 }]).png().toFile(out("preview.png"));
}
console.log("done", Date.now() - t0, "ms");
