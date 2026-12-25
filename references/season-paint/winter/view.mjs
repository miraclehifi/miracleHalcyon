import { sharp } from "./render.mjs"; const D = "D:/Coding/project/miracleHalcyon/specs/ui/images/season/", half = (f) => sharp(f).resize(1440, 819, { kernel: "lanczos3" }).png().toBuffer();
const sky = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="819"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe8f0"/><stop offset="1" stop-color="#f6f3ee"/></linearGradient></defs><rect width="1440" height="819" fill="url(#a)"/></svg>`);
const what = process.argv.slice(2);
if (!what.length || what.includes("day")) await sharp(sky).composite([{ input: await half("left.png") }, { input: await half("right.png") }]).png().toFile("view.png");
if (!what.length || what.includes("night")) await sharp(D + "night-snow-bg.jpg").composite([{ input: await half("night-left.png") }, { input: await half("night-right.png") }, { input: D + "night-snow-glow.png" }]).png().toFile("night-view.png");
