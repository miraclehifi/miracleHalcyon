// layers + haze -> left.png right.png limb-front.png, view.png
import { sharp } from "./render.mjs"; import { LEFT } from "./layout.mjs";
const D = "D:/Coding/project/miracleHalcyon/specs/ui/images/season/", W = 2880, H = 1638, O = { left: 0, top: 0 };
for (const n of ["left", "right"]) {
  const hz = await sharp(`_haze-${n}.png`).resize(W, H, { kernel: "cubic" }).ensureAlpha().linear([1, 1, 1, .48], [0, 0, 0, 0]).png().toBuffer();
  await sharp(hz).composite([{ input: `_${n}.png`, ...O }]).png({ compressionLevel: 9 }).toFile(`${n}.png`);
}
// the far hind leg lies behind the limb: cut the limb there, between the near edge of the thigh and the tail
const m = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 1440 819"><path d="M1321 292.6L1337.5 292.8L1342 296L1347.5 299L1353 301L1354.5 306L1353 313L1321 313Z" fill="#fff"/></svg>`);
await sharp("_front.png").composite([{ input: m, blend: "dest-in" }]).png({ compressionLevel: 9 }).toFile("limb-front.png");
const half = (f) => sharp(f).resize(1440, 819, { kernel: "lanczos3" }).png().toBuffer();
const cat = await sharp(D + "kitten-at2x.png").resize(202).png().toBuffer();
await sharp(D + "summer-bg.jpg").resize(1440, 819).composite([{ input: await half("left.png"), ...O }, { input: await half("right.png"), ...O }, { input: cat, left: 1216, top: 228 }, { input: await half("limb-front.png"), ...O }]).png().toFile("view.png");
