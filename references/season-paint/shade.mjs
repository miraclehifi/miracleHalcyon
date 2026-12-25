import { createRequire } from "node:module"; const sharp = createRequire("D:/Coding/project/miracleHalcyon/package.json")("sharp"); const D = "D:/Coding/project/miracleHalcyon/specs/ui/images/season/";
// 影子只落在枝条上：[季节图, 输出, 页面区域 x y w h, 影子路径（页面坐标）]
for (const [src, out, x, y, w, h, d] of [["paint-summer/right.png", "kitten-shade.png", 1200, 270, 230, 50, "M1232 288h64v11h-64zM1296 288h84v12h-84z"], ["paint-autumn/right.png", "squirrel-shade.png", 1290, 290, 150, 40, "M1320 300h64v11h-64z"]]) {
  const a = await sharp(src).ensureAlpha().extract({ left: x * 2, top: y * 2, width: w * 2, height: h * 2 }).png().toBuffer();
  const s = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="${x} ${y} ${w} ${h}"><defs><filter id="b" x="-50%" y="-150%" width="200%" height="400%"><feGaussianBlur stdDeviation="2.4"/></filter></defs><path d="${d}" fill="#1a1838" opacity=".5" filter="url(#b)"/></svg>`)).png().toBuffer();
  await sharp(s).composite([{ input: a, blend: "dest-in" }]).png().toFile(D + out);
}
