// 05 树荫的网页素材：node web.mjs → src/assets/season/summer/*.webp。先在本目录跑 node scene.mjs right-upper,right-lower,left,haze-left,haze-right,front
// 坐标以设计稿像素（1440×819）为准，每张只保留自己的范围；范围同时写在 PaintedShade.astro
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sharp } from "./render.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const ART = at("specs/ui/images/season/"), OUT = at("src/assets/season/summer/"), W = 2880, H = 1638;
mkdirSync(OUT, { recursive: true });
const haze = async (side) => sharp(await sharp(`_haze-${side}.png`).resize(W, H, { kernel: "cubic" }).ensureAlpha().linear([1, 1, 1, 0.48], [0, 0, 0, 0]).png().toBuffer());
const save = async (name, image, [x, y, w, h], scale, quality) => {
  const cut = await sharp(await image.png().toBuffer()).extract({ left: x * 2, top: y * 2, width: w * 2, height: h * 2 }).png().toBuffer();
  await sharp(cut).resize(Math.round(w * scale)).webp({ quality, alphaQuality: 85, effort: 6, smartSubsample: true }).toFile(`${OUT}${name}.webp`);
  console.log(name, `${(statSync(`${OUT}${name}.webp`).size / 1024).toFixed(0)}KB`);
};
await Promise.all([
  save("left", (await haze("left")).composite([{ input: "_left.png" }]), [0, 60, 400, 759], 1.5, 70),
  save("right-back", (await haze("right")).composite([{ input: "_right-lower.png" }]), [1040, 0, 400, 819], 1.4, 70),
  save("right-branch", sharp("_right-upper.png"), [1050, 80, 390, 410], 2, 80),
  save("limb-front", sharp(`${ART}kitten-limb-front.png`), [1318, 288, 40, 28], 2, 90),
  sharp(`${ART}summer-bg.jpg`).webp({ quality: 92, effort: 6, smartSubsample: true }).toFile(`${OUT}sky.webp`),
  sharp(`${ART}kitten-full.png`).resize(760).webp({ quality: 80, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(`${OUT}kitten.webp`),
  sharp(`${ART}kitten-shade.png`).webp({ quality: 80 }).toFile(`${OUT}kitten-shade.webp`),
  ...[["left", 0], ["right", 1040]].map(async ([side, x]) => sharp(await sharp(await (await haze(side)).png().toBuffer()).extract({ left: x * 2, top: 0, width: 800, height: H }).png().toBuffer()).resize(200).webp({ quality: 70, alphaQuality: 80 }).toFile(`${OUT}haze-${side}.webp`)),
]);
