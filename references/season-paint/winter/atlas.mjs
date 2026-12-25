// 冬季会动的枝条：node atlas.mjs [melt frost snow heavy] → src/assets/season/winter/{名}.webp、{名}-small.webp 与 src/components/reader/scene/painted/winter/{名}.json
// 排布四种共用，积雪和配色各画一份。一簇细枝连枝上的薄雪是一条直的小图，沿枝轴铺开；枝干和长枝上的雪、红果、冰凌各自独立。
// 夜里的两种不画灯光，灯由页面上的着色器加。坐标为设计稿像素（1440×819）
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HANDS, resetIds } from "./lib.mjs"; import { renderAll, sharp, svgDoc } from "./render.mjs";
import { AIR, closed, MODES, plant } from "./scene.mjs"; import { LEFT, RIGHT } from "./layout.mjs";
import { berries, icicle, LAMP, LAMPDEFS, limb, snowCap } from "./winter.mjs";
const at = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const K = 3, SCALE = 1.6, WIDTH = 1024, PAD = 3, SMALL = 0.62; // SCALE：每个稿像素合多少图集像素
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
const OUT = at("src/assets/season/winter/"), DATA = at("src/components/reader/scene/painted/winter/");
mkdirSync(OUT, { recursive: true }); mkdirSync(DATA, { recursive: true });
const PARTS = [["left", LEFT, () => true], ["right", RIGHT, (y) => y >= 455], ["branch", RIGHT, (y) => y < 455]];
const page = (p) => [p[0] / K, p[1] / K];
const nearest = ([x, y], pts) => {
  let best = { d: 1e9, u: 0 };
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], ex = pts[i + 1][0] - ax, ey = pts[i + 1][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), d = Math.hypot(x - ax - ex * t, y - ay - ey * t); if (d < best.d) best = { d, u: (i + t) / (pts.length - 1) }; }
  return best;
};

async function build(name) {
  const M = MODES[name];
  if (M.env.night) LAMP.x = -1e7; // 夜里的灯另加
  const cells = [];
  const cell = (w, h, body, extra) => cells.push({ w: Math.ceil(w * SCALE), h: Math.ceil(h * SCALE), body, ...extra }) - 1;
  // 正着放：稿中的一块矩形
  const flat = (x0, y0, x1, y1, body, extra = {}) => cell(x1 - x0, y1 - y0, `<g transform="scale(${SCALE / K}) translate(${-x0 * K} ${-y0 * K})">${body}</g>`, { x: x0, y: y0, ...extra });
  // 转成竖直：根在上，沿轴往下
  const upright = (pts, body, margin) => {
    const root = pts[0], far = pts.reduce((a, p) => (Math.hypot(p[0] - root[0], p[1] - root[1]) > Math.hypot(a[0] - root[0], a[1] - root[1]) ? p : a)), long = Math.hypot(far[0] - root[0], far[1] - root[1]);
    const [ax, ay] = [(far[0] - root[0]) / long, (far[1] - root[1]) / long], along = pts.map((p) => (p[0] - root[0]) * ax + (p[1] - root[1]) * ay), across = pts.map((p) => Math.abs((p[0] - root[0]) * ay - (p[1] - root[1]) * ax));
    const from = Math.min(...along) - 10, to = Math.max(...along) + margin, half = Math.max(...across) + margin, turn = (Math.atan2(ax, ay) * 180) / Math.PI;
    return cell(half * 2, to - from, `<g transform="scale(${SCALE / K}) translate(${half * K} ${-from * K}) rotate(${turn}) translate(${-root[0] * K} ${-root[1] * K})">${body}</g>`, { strip: { root, axis: [ax, ay], from, half } });
  };
  const seedOf = (() => { const r = [3, 5, 8]; return (i) => r[i % 3]; })();
  HANDS.amp = 0.25;
  const lumps = M.frost ? [] : [[9, 6.4], [7.4, 5.4], [6, 4.6]].map(([w, h], i) => flat(-w - 4, -h - 4, w + 4, h * 0.6 + 4, snowCap(M.env, 0, 0, w * K, h * K, seedOf(i) + 40, 0), { lump: w }));
  const plans = PARTS.map(([part, SIDE, keep]) => {
    const P = plant(SIDE, M, AIR[M.m]), own = (l) => keep(l.pts[1][1]);
    const limbs = SIDE.limbs.filter((l) => own(l) && (l.pts[0][0] < 0 || l.pts[0][0] > 1440)), subs = SIDE.limbs.filter((l) => own(l) && !limbs.includes(l)), rears = SIDE.rearLimbs.filter(own);
    const box = (pts, m) => [Math.min(...pts.map((p) => p[0])) - m, Math.min(...pts.map((p) => p[1])) - m, Math.max(...pts.map((p) => p[0])) + m, Math.max(...pts.map((p) => p[1])) + m];
    const line = (l, n) => { const c = P.sp[l.id].map(page); return Array.from({ length: n + 1 }, (_, i) => c[Math.round((i * (c.length - 1)) / n)].map(r1)); };
    const mains = limbs.map((l) => { const p = line(l, 12); const [x0, y0, x1, y1] = box(p, 18); return { l, p, wood: flat(x0, y0, x1, y1, limb(M.env, closed(l)) + (M.frost ? P.snowLimb(M.env, l, l.seed + 2) : ""), { whole: true }) }; }); // 枝干按带子取图，不能裁边
    const twigs = [], tops = [];
    const bough = (l, env, front) => { twigs.push({ key: l, front, cell: upright(l.pts.map(([x, y]) => [x, y]), limb(env, closed(l)) + (M.frost ? P.snowLimb(env, l, l.seed + (front ? 2 : 0)) : ""), 14), sections: 5, hub: true }); };
    // 每簇细枝：木、芽、薄雪画在一起；长枝上的雪单独放，能掉
    const spray = (list, G, front) => {
      const [first] = list, bodies = { wood: "", bud: "", caps: "", snow: "" }, loose = [];
      for (const t of list) { const { wood, bud, caps, runs } = G.parts.get(t.id); bodies.wood = wood + bodies.wood; bodies.bud += bud; bodies.caps += caps; runs.forEach((run) => (!M.frost && front && !t.lv && run.H > 4 ? loose.push(run) : (bodies.snow += run.svg))); }
      const key = { spray: first }; twigs.push({ key, root: page(first.pts[0]), front, nodes: list.flatMap((t) => t.pts.slice(1).map(page)), cell: upright(list.flatMap((t) => t.pts.map(page)), bodies.wood + bodies.bud + bodies.caps + bodies.snow, M.frost ? 7 : 13), sections: 4 });
      loose.forEach((run) => tops.push({ on: key, run, front: 1 }));
    };
    // 哪几簇归这一块：看它长在哪根枝干上
    const all = [...SIDE.limbs, ...SIDE.rearLimbs], home = (p) => all.map((l) => ({ l, ...nearest(p, l.pts) })).sort((a, b) => a.d - b.d)[0];
    const mine = (G) => (G.sprays ?? []).filter((list) => own(home(page(list[0].pts[0])).l));
    mine(P.R).forEach((list) => spray(list, P.B, 0)); rears.forEach((l) => bough(l, P.back, 0));
    mine(P.g).forEach((list) => spray(list, P.G, 1)); subs.forEach((l) => bough(l, M.env, 1));
    if (!M.frost) { rears.forEach((l) => P.limbRuns(P.back, l, l.seed).forEach((run) => tops.push({ on: l, run, front: 0, keeps: true }))); [...limbs, ...subs].forEach((l) => P.limbRuns(M.env, l, l.seed + 2).forEach((run) => tops.push({ on: l, run, front: 1 }))); }
    const main = limbs.find((l) => l.id === "main"), ice = M.ice && main ? SIDE.ice.map(([x, l, w, sd]) => { const p = P.sp.main.reduce((a, q) => (Math.abs(q[0] - x * K) < Math.abs(a[0] - x * K) ? q : a)); return { on: main, root: [p[0] / K, p[1] / K + (p[2] / K) * 0.3], tip: [p[0] / K, (p[1] + p[2] * 0.46) / K + l * 1.45], body: icicle(M.env, p[0], p[1] + p[2] * 0.46, l * K, w * K, sd), box: [p[0] / K - 6, p[1] / K - 2, p[0] / K + 6, p[1] / K + l * 1.5 + 12], keeps: true, fixed: true, front: 1, down: true }; }) : [];
    const hung = (list, nodes, env, front) => list.map((b) => { const n = nodes.reduce((a, q) => (Math.hypot(q[0] - b.x * K, q[1] - b.y * K) < Math.hypot(a[0] - b.x * K, a[1] - b.y * K) ? q : a)), [x, y] = page(n); return { near: [x, y], root: [x, y], body: berries(env, n, b), box: [x - 34, y - 12, x + 34, y + 46], keeps: true, front, down: true }; });
    const fruit = [...hung(SIDE.rearBerries, P.rnodes, P.back, 0), ...hung(SIDE.berries, P.nodes, M.env, 1)].filter(({ near }) => own(home(near).l));
    return { part, mains, twigs, tops: [...ice, ...tops, ...fruit], subs, rears, limbs };
  });
  for (const plan of plans) for (const top of plan.tops) {
    if (top.run) { const s = top.run.seg.map(page), m = s[s.length >> 1], h = top.run.H * 1.5 + 9; top.root = m; top.body = top.run.svg; top.box = [Math.min(...s.map((p) => p[0])) - 9, Math.min(...s.map((p) => p[1])) - h, Math.max(...s.map((p) => p[0])) + 9, Math.max(...s.map((p) => p[1])) + 11]; top.fixed = true; }
    top.cell = flat(...top.box, top.body);
  }

  // ---- 先松松地画一大张，再逐块裁掉空边、装箱
  const pack = (list, width) => { let x = 0, y = 0, row = 0; for (const c of [...list].sort((a, b) => b.h - a.h)) { if (x + c.w > width) { x = 0; y += row + PAD; row = 0; } c.x0 = x; c.y0 = y; x += c.w + PAD; row = Math.max(row, c.h); } return y + row; };
  const wide = 2048, tall = pack(cells, wide);
  const [sheet] = await renderAll([{ w: wide, h: tall, svg: svgDoc(wide, tall, `0 0 ${wide} ${tall}`, `<defs>${LAMPDEFS}</defs>${cells.map((c) => `<svg x="${c.x0}" y="${c.y0}" width="${c.w}" height="${c.h}" overflow="hidden">${c.body}</svg>`).join("")}`) }]);
  const { data: raw } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const c of cells) {
    if (c.whole) { c.cut = { left: c.x0, top: c.y0, width: c.w, height: c.h }; continue; }
    let [x0, y0, x1, y1] = [c.w, c.h, 0, 0];
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (raw[((c.y0 + y) * wide + c.x0 + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    if (x1 <= x0) throw new Error("空的小图");
    if (c.strip) { const mid = c.strip.half * SCALE, reach = Math.ceil(Math.max(mid - x0, x1 - mid)) + 1; x0 = Math.max(0, Math.floor(mid - reach)); x1 = Math.min(c.w, Math.ceil(mid + reach)); c.strip.half = (x1 - x0) / 2 / SCALE; c.strip.from += y0 / SCALE; c.strip.long = (y1 - y0) / SCALE; } // 轴要留在正中
    else { c.x += x0 / SCALE; c.y += y0 / SCALE; }
    c.cut = { left: c.x0 + x0, top: c.y0 + y0, width: x1 - x0, height: y1 - y0 }; c.w = x1 - x0; c.h = y1 - y0;
  }
  const height = pack(cells, WIDTH), rect = (i) => [cells[i].x0, cells[i].y0, cells[i].w, cells[i].h];
  const pieces = await Promise.all(cells.map(async (c) => ({ input: await sharp(sheet).extract(c.cut).png().toBuffer(), left: c.x0, top: c.y0 })));

  // ---- 骨架
  const data = { size: [WIDTH, height], lumps: lumps.map((i) => rect(i)) }, used = new Set(lumps);
  for (const { part, mains, twigs, tops, subs } of plans) {
    const strips = twigs.map((t) => { const { root, axis, from, half, long } = cells[t.cell].strip; return Array.from({ length: t.sections + 1 }, (_, i) => { const d = from + (long * i) / t.sections; return [r1(root[0] + axis[0] * d), r1(root[1] + axis[1] * d)]; }); });
    const onMain = (p) => mains.map(({ p: q }, i) => ({ on: -1 - i, ...nearest(p, q) })).sort((a, b) => a.d - b.d)[0];
    const stubs = [], twigRows = twigs.map((t, i) => {
      const p = strips[i], root = t.root ?? t.key.pts[0];
      const boughs = twigs.map((b, j) => ({ b, j })).filter(({ b }) => b.hub && b !== t && b.front === t.front).map(({ b, j }) => ({ on: j, ...nearest(root, strips[j]), d: nearest(root, b.key.pts).d })).sort((a, b) => a.d - b.d)[0], main = onMain(root);
      const on = !t.hub && boughs && boughs.d < main.d ? boughs : t.hub && !subs.includes(t.key) ? { on: -1, u: 0 } : main; // 后排的枝干从画面外伸进来，根部不动
      return [p, [on.on, r3(on.u)], t.front, r1(cells[t.cell].strip.half), rect(t.cell)];
    });
    const rows = tops.map((top) => {
      const { root } = top, c = cells[top.cell]; let twig, u;
      const holder = top.near ? twigs.findIndex((t) => t.nodes?.some((n) => Math.hypot(n[0] - top.near[0], n[1] - top.near[1]) < 0.01)) : twigs.findIndex((t) => t.key === top.on);
      if (holder >= 0) { twig = holder; u = nearest(root, strips[holder]).u; }
      else { const m = onMain(root); twig = twigs.length + stubs.push([[[r1(root[0]), r1(root[1])], [r1(root[0] + 3), r1(root[1])]], [m.on, r3(m.u)], 1, 0.01, null]) - 1; u = 0; }
      const kind = top.keeps ? 0 : 1 + (c.w / SCALE > 34 ? 0 : c.w / SCALE > 20 ? 1 : 2); // 0 不会掉；否则掉哪种雪块
      return [...rect(top.cell), r1(c.x + c.w / SCALE / 2), r1(c.y + c.h / SCALE / 2), r1(root[0]), r1(root[1]), top.down ? 1 : -1, twig, r3(u), top.front, kind, top.fixed ? 1 : 0];
    });
    const drips = tops.filter((t) => t.tip).map((t) => [...t.tip.map(r1), onMain(t.root).on]);
    data[part] = { limbs: mains.map(({ p }) => p), limbWood: mains.map(({ wood }) => [cells[wood].x0, cells[wood].y0, r1(cells[wood].x), r1(cells[wood].y), SCALE]), twigs: [...twigRows, ...stubs], tops: rows, ...(drips.length ? { drips } : {}) };
    if (part === "branch") [...mains.map(({ wood }) => wood), ...twigs.map((t) => t.cell), ...tops.map((t) => t.cell)].forEach((i) => used.add(i));
  }
  const canvas = (list) => sharp({ create: { width: WIDTH, height, channels: 4, background: "#0000" } }).composite(list).png().toBuffer(), webp = { effort: 6, smartSubsample: true };
  const file = `${OUT}${name}.webp`, small = `${OUT}${name}-small.webp`, json = `${DATA}${name}.json`;
  await sharp(await canvas(pieces)).webp({ ...webp, quality: M.frost ? 70 : 78, alphaQuality: M.frost ? 65 : 80 }).toFile(file);
  await sharp(await sharp(await canvas(pieces.filter((_, i) => used.has(i)))).resize(Math.round(WIDTH * SMALL)).png().toBuffer()).webp({ ...webp, quality: 70, alphaQuality: 60 }).toFile(small);
  writeFileSync(json, JSON.stringify(data));
  const kb = (f) => `${(statSync(f).size / 1024) | 0}KB`;
  console.log(name, `${WIDTH}×${height}`, kb(file), "手机", kb(small), "骨架", kb(json), plans.map((p) => `${p.part} ${p.mains.length} 干 ${p.twigs.length} 簇 ${p.tops.length} 块`).join(" | "));
}
resetIds();
for (const name of process.argv.slice(2).filter((a) => MODES[a])) await build(name);
