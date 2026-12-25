import { sharp } from "./kit.mjs"; const [out, w, cols, ...ids] = process.argv.slice(2), Wd = +w, Hd = Math.round(Wd * 819 / 1440), c = +cols, { existsSync } = await import("node:fs");
const l = []; for (const [i, id] of ids.entries()) if (existsSync(`out/${id}/view.png`)) l.push({ input: await sharp(`out/${id}/view.png`).resize(Wd, Hd).png().toBuffer(), left: (i % c) * (Wd + 6), top: (i / c | 0) * (Hd + 6) });
await sharp({ create: { width: c * (Wd + 6), height: Math.ceil(ids.length / c) * (Hd + 6), channels: 3, background: "#fff" } }).composite(l).png().toFile(out);
