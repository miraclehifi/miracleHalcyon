// 03 的缩成团的麻雀、02 与 04 的小影子：node residents.mjs → src/assets/season/spring/{puffed,shadow,peek-still}.webp
// 小影子先按夜里压暗（和设计稿一致：暗部压到 56%，眼睛与边光保留）。各块的位置写在 painted/puffed.ts、painted/peek.ts、painted/umbrella.ts
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sharp } from "./render.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const ART = at("specs/ui/images/season/"), OUT = at("src/assets/season/spring/");
const svg = (w, h, body, box = `0 0 ${w} ${h}`) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}"><defs><filter id="s" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3"/></filter><filter id="m" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.2"/></filter></defs>${body}</svg>`);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pixels = async (input, fn) => { const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < data.length; i += 4) fn(data, i); return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer(); };
const tidy = (d, i) => { d[i + 3] = Math.max(0, d[i + 3] - 90) * (255 / 165); }; // 收掉去底留下的白边
const night = (d, i) => { tidy(d, i); const k = 0.56 + 0.44 * smooth(105, 185, Math.max(d[i], d[i + 1], d[i + 2])); d[i] *= k * 0.94; d[i + 1] *= k * 0.95; d[i + 2] *= k + (1 - k) * 0.12; };
const cut = async (input, [x, y, w, h], scale) => { const b = await sharp(input).extract({ left: x, top: y, width: w, height: h }).png().toBuffer(), W = Math.round(w * scale), H = Math.round(h * scale); return { input: await sharp(b).resize(W, H, { fit: "fill", kernel: "lanczos3" }).png().toBuffer(), w: W, h: H }; };
// 摆成一行，返回每块的位置
const sheet = async (name, pieces, quality) => {
  let x = 0; const from = {}, list = []; const height = Math.max(...Object.values(pieces).map((p) => p.h));
  for (const [key, { input, w, h }] of Object.entries(pieces)) { from[key] = [x, 0, w, h]; list.push({ input, left: x, top: 0 }); x += w + 4; }
  const png = await sharp({ create: { width: x - 4, height, channels: 4, background: "#0000" } }).composite(list).png().toBuffer();
  await sharp(png).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(`${OUT}${name}.webp`);
  console.log(name, `${(statSync(`${OUT}${name}.webp`).size / 1024).toFixed(0)}KB`, JSON.stringify({ size: [x - 4, height], ...from }));
};
const shade = async (w, h, color) => ({ input: await sharp(svg(w, h, `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w * 0.36}" ry="${h * 0.2}" fill="${color}" filter="url(#s)"/>`)).png().toBuffer(), w, h });

// ---- 03：闭着眼缩成一团；眯开一只眼的小图盖在闭眼上
const puffed = await pixels(`${ART}sparrow-puffed-full.png`, tidy);
const EYE = [160, 130, 90, 74];
const eye = await sharp(svg(EYE[2], EYE[3], `<ellipse cx="205" cy="168" rx="36" ry="27" fill="#4f4640" filter="url(#s)"/><ellipse cx="205" cy="170" rx="23" ry="18" fill="#2a1a15"/><path d="M186 176Q204 192 224 175Q214 184 204 184Q194 184 186 176Z" fill="#7a4a30"/><ellipse cx="212" cy="164" rx="5.4" ry="5" fill="#fff"/><ellipse cx="198" cy="177" rx="2.4" ry="2" fill="#fff" opacity=".45"/><path d="M178 172Q190 150 208 150Q224 151 233 166" fill="none" stroke="#241510" stroke-width="5" stroke-linecap="round"/><path d="M182 158Q200 141 226 150" fill="none" stroke="#a5714d" stroke-width="3.4" stroke-linecap="round" opacity=".75"/>`, EYE.join(" "))).png().toBuffer();
const S3 = 300 / 703;
await sheet("puffed", { body: await cut(puffed, [0, 0, 703, 666], S3), eye: await cut(eye, [0, 0, EYE[2], EYE[3]], S3), shade: await shade(150, 26, "#1a1838") }, 82);

// ---- 02、04：小影子。眼皮取眼睛四周毛的颜色（上下左右各取一处，往中间过渡），边缘化开，下缘一道弯线
const lids = async (input, box, eyes) => {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const near = (x, y) => { const c = [0, 0, 0]; let n = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const o = ((Math.round(y) + j) * info.width + Math.round(x) + i) * 4; for (let k = 0; k < 3; k++) c[k] += data[o + k]; n++; } return c.map((v) => v / n); };
  const put = Buffer.alloc(box[2] * box[3] * 4);
  for (const [x, y, rx, ry] of eyes) {
    const out = 1.34, [l, r, t, b] = [near(x - rx * out, y), near(x + rx * out, y), near(x, y - ry * out), near(x, y + ry * out)];
    for (let j = 0; j < box[3]; j++) for (let i = 0; i < box[2]; i++) {
      const u = (box[0] + i - x) / rx, v = (box[1] + j - y) / ry, d = Math.hypot(u, v); if (d > 1.32) continue;
      const w = [out - u, out + u, out - v, out + v].map((q) => 1 / Math.max(0.05, 2 * out - q) ), sum = w[0] + w[1] + w[2] + w[3], o = (j * box[2] + i) * 4;
      for (let k = 0; k < 3; k++) put[o + k] = (r[k] * w[1] + l[k] * w[0] + b[k] * w[3] + t[k] * w[2]) / sum;
      put[o + 3] = 255 * (1 - smooth(1.06, 1.32, d));
    }
  }
  const base = await sharp(put, { raw: { width: box[2], height: box[3], channels: 4 } }).png().toBuffer();
  return sharp(base).composite([{ input: svg(box[2], box[3], eyes.map(([x, y, rx, ry]) => `<path d="M${x - rx * 0.72} ${y + ry * 0.2}Q${x} ${y + ry * 0.75} ${x + rx * 0.72} ${y + ry * 0.2}" fill="none" stroke="#0e1022" stroke-width="5" stroke-linecap="round"/>`).join(""), box.join(" ")) }]).png().toBuffer();
};
const PEEK = [130, 0, 460, 320], PEEK_EYES = [235, 145, 220, 105];
// 去掉混进来的花：只留毛茸茸的身子，下缘柔一点（会被花挡住）
const peekMask = svg(704, 562, `<path d="M283 0H470V70Q560 90 577 230Q578 270 562 304L440 312H270L186 300Q150 250 176 180Q205 90 283 60Z" fill="#000" filter="url(#m)"/>`);
const peek = await sharp(await pixels(`${ART}shadow-peek-full.png`, night)).composite([{ input: peekMask, blend: "dest-in" }]).png().toBuffer();
const umbrella = await pixels(`${ART}shadow-umbrella-full.png`, night);
const U_EYES = [175, 285, 190, 95], S2 = 0.44;
await sheet("shadow", {
  umbrella: await cut(umbrella, [0, 0, 520, 597], S2),
  peek: await cut(peek, PEEK, S2),
  peekLids: await cut(await lids(peek, PEEK_EYES, [[277, 191, 32, 37], [407, 206, 37, 38]]), [0, 0, PEEK_EYES[2], PEEK_EYES[3]], S2),
  umbrellaLids: await cut(await lids(umbrella, U_EYES, [[209, 322, 28, 36], [321, 335, 37, 39]]), [0, 0, U_EYES[2], U_EYES[3]], S2),
  shade: await shade(150, 26, "#060a16"),
}, 84);

// ---- 02 的静态图：小影子与挡住它的花（设计稿的两层）
const box = { left: 2580, top: 370, width: 300, height: 310 };
const meta = await sharp(`${ART}scene-02-resident.png`).metadata();
const whole = await sharp({ create: { width: 2880, height: 1638, channels: 4, background: "#0000" } }).composite([{ input: `${ART}scene-02-resident.png`, left: Math.min(2616, 2880 - meta.width), top: 384 }, { input: `${ART}scene-02-cover.png`, left: 0, top: 0 }]).png().toBuffer();
await sharp(whole).extract(box).webp({ quality: 80, alphaQuality: 88, effort: 6 }).toFile(`${OUT}peek-still.webp`);
console.log("peek-still", `${(statSync(`${OUT}peek-still.webp`).size / 1024).toFixed(0)}KB`, "稿中", box.left / 2, box.top / 2, box.width / 2, box.height / 2);
