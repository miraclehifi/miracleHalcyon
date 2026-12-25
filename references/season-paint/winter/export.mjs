// node export.mjs <工作目录>：把 out/NN 的分层图导出到 specs/ui/images/season/scene-NNr-{层}（手机稿 scene-16m-{层}），并打印居民的位置（页面像素）
// 层：bg 远景、back 天空与雪地、shade 居民影子、resident 居民、cover 盖住居民脚下的雪、left / right 枝条、weather 雪、light 暖光
import fs from "node:fs"; import { sharp, D } from "../scenes/kit.mjs"; const O = process.argv[2] + "/out/"; let sum = 0;
const rows = await Promise.all(["13", "14", "15", "16", "16m"].flatMap((id) => ["bg", "ground", "shade", "resident", "cover", "left", "right", "weather", "light"].map(async (k) => {
  const f = `${O}${id}/${k}.${k === "bg" ? "jpg" : "png"}`; if (!fs.existsSync(f)) return; const t = `scene-${id === "16m" ? id : id + "r"}-${k === "ground" ? "back" : k}.${k === "bg" ? "jpg" : "png"}`; let im = sharp(f), at = "";
  if (id === "16m") im = sharp(await im.extract(k === "bg" ? { left: 0, top: 0, width: 390, height: 800 } : { left: 0, top: 0, width: 780, height: 1600 }).png().toBuffer());
  if (k === "resident") { const { data, info } = await im.trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true }); im = sharp(data); at = ` x ${-info.trimOffsetLeft / 2} y ${-info.trimOffsetTop / 2} w ${info.width / 2} h ${info.height / 2}`; }
  await (k === "bg" ? im.jpeg({ quality: 93, chromaSubsampling: "4:4:4" }) : im.png({ compressionLevel: 9 })).toFile(D + t); const z = fs.statSync(D + t).size; sum += z; return `${t} ${(z / 1024) | 0}KB${at}`; })));
console.log(rows.filter(Boolean).join("\n"), "\n合计", (sum / 1e6).toFixed(1), "MB");
