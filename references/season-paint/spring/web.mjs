// 春季的远景、虚化花团与静态图：node web.mjs → src/assets/season/spring/*.webp。会动的枝条见 atlas.mjs，麻雀见 sparrow.mjs
// 静态图只在减弱动效或没有 WebGL2 时用。坐标为设计稿像素（1440×819），范围同时写在 PaintedSpring.astro
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FLOWERS } from "./flowers.mjs";
import { HAZE, LEFT, RIGHT } from "./layout.mjs";
import { paintFlower, resetIds } from "./lib.mjs";
import { renderAll, sharp, svgDoc } from "./render.mjs";
import { side } from "./scene.mjs";
import { draw, puddles, rain } from "../scenes/kit.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const ART = at("specs/ui/images/season/"), OUT = at("src/assets/season/spring/"), W = 2880, H = 1638, K = 3;
mkdirSync(OUT, { recursive: true });
// 右侧拆成麻雀那根（手机也用）和右下那根
const half = (keep) => ({ limbs: RIGHT.limbs.filter((l) => keep(l.pts[1])), knots: RIGHT.knots.filter(keep), flowers: RIGHT.flowers.filter((f) => keep(f.node)), buds: RIGHT.buds.map((b) => (keep(b.node) ? b : null)) });
const upper = ([, y]) => y < 500;
const whole = (S) => side({ ...S, buds: S.buds.filter(Boolean) });
const haze = (list) => { resetIds(); return list.map((p) => `<g transform="translate(${p.x * K} ${p.y * K}) rotate(${p.rot}) scale(${p.s * K})">${paintFlower(FLOWERS[p.f])}</g>`).join(""); };
const doc = (w, h, body) => ({ w, h, svg: svgDoc(w, h, `0 0 ${1440 * K} ${819 * K}`, body) });
const [left, lower, branch, hazeLeft, hazeRight] = await renderAll([doc(W, H, whole(LEFT)), doc(W, H, whole(half((p) => !upper(p)))), doc(W, H, whole(half(upper))), doc(W / 2, H / 2, haze(HAZE.left)), doc(W / 2, H / 2, haze(HAZE.right))]);
const FADE = 0.42; // 花团比设计稿的整层再淡一点，和树荫一致
const soft = async (image) => sharp(await sharp(await sharp(image).blur(9).png().toBuffer()).resize(W, H).ensureAlpha().linear([1, 1, 1, FADE], [0, 0, 0, 0]).png().toBuffer());
const save = async (name, input, [x, y, w, h], scale, quality) => {
  const cut = await sharp(input).extract({ left: x * 2, top: y * 2, width: w * 2, height: h * 2 }).png().toBuffer();
  await sharp(cut).resize(Math.round(w * scale)).webp({ quality, alphaQuality: 85, effort: 6, smartSubsample: true }).toFile(`${OUT}${name}.webp`);
  console.log(name, `${(statSync(`${OUT}${name}.webp`).size / 1024).toFixed(0)}KB`);
};
const [softLeft, softRight] = await Promise.all([hazeLeft, hazeRight].map(async (image) => (await soft(image)).png().toBuffer()));
const over = (base, top) => sharp(base).composite([{ input: top }]).png().toBuffer();
// 03、04 的水洼画进远景；位置同时写在 painted/spring.ts，涟漪和浮着的花瓣落在里面
const DAY_POND = [[250, 792, 210, 17], [560, 776, 120, 9], [880, 797, 190, 15], [1010, 752, 90, 7], [1230, 790, 200, 18], [420, 748, 70, 5]];
const NIGHT_POND = [[250, 792, 210, 16], [560, 778, 120, 8], [1090, 786, 250, 22], [1370, 800, 110, 12]];
const pond = async (body) => sharp(await draw(body)).resize(1440, 819).png().toBuffer();
// 远景：整幅；手机竖着只看得到中间，另存中间那一条
const sky = async (name, input, quality) => {
  const options = { quality, effort: 6, smartSubsample: true };
  await sharp(input).webp(options).toFile(`${OUT}${name}.webp`);
  await sharp(input).extract({ left: 470, top: 0, width: 500, height: 819 }).webp({ ...options, quality: quality - 6 }).toFile(`${OUT}${name}-tall.webp`);
  console.log(name, ...["", "-tall"].map((s) => `${(statSync(`${OUT}${name}${s}.webp`).size / 1024).toFixed(0)}KB`));
};
await Promise.all([
  save("left", await over(softLeft, left), [0, 0, 400, 819], 1.5, 72),
  save("right-back", await over(softRight, lower), [1040, 0, 400, 819], 1.4, 72),
  save("right-branch", branch, [1050, 60, 390, 460], 1.8, 78),
  save("haze-left", softLeft, [0, 0, 400, 819], 0.5, 70),
  save("haze-right", softRight, [1040, 0, 400, 819], 0.5, 70),
  // 远山会落在简介的链接后面，掺一成白，保证对比度
  sky("sky-day", await sharp(`${ART}spring-bg.jpg`).linear(0.9, 25).png().toBuffer(), 90),
  sky("sky-night", `${ART}scene-02-bg.jpg`, 86),
  sky("sky-rain", await over(`${ART}scene-03-bg.jpg`, await pond(puddles(DAY_POND, { top: "#dfe8ee", bottom: "#c3d1dc", edge: "#ffffff", alpha: 0.8 }))), 86),
  sky("sky-rain-night", await over(`${ART}scene-04-bg.jpg`, await pond(puddles(NIGHT_POND, { top: "#33486a", bottom: "#24344f", edge: "#6d83a8", alpha: 0.75 }))), 86),
  // 静态图里的雨：比会动时少一半
  sharp(await draw(rain({ n: 165, seed: 4, len: [16, 34], w: [0.6, 1.1], slant: 0.22, color: "#6f8aa3", alpha: [0.2, 0.5] }) + rain({ n: 30, seed: 9, len: [30, 46], w: [1.1, 1.6], slant: 0.22, color: "#ffffff", alpha: [0.4, 0.7] }))).resize(1440).webp({ quality: 60, alphaQuality: 60, effort: 6 }).toFile(`${OUT}rain-still.webp`),
]);
