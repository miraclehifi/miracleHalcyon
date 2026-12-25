// 11 秋雨（昼）：雨中的芦苇湖。芦苇、木栈桥、替松鼠挡雨的荷叶、白天的涟漪；坐标为页面像素
import { catmull, brush, pathOf, rng, lerp, clamp, HANDS } from "./lib.mjs";
export const SHORE = 664, DOCK = 708; // 水天交界；栈桥面上松鼠脚底的高度
const f1 = (v) => v.toFixed(1), line = (p, w, c, op = 1) => `<path d="${brush(p, typeof w === "function" ? w : () => w)}" fill="${c}" opacity="${op}"/>`;
const PAL = { straw: ["#f7e6bd", "#eac78d", "#cda684", "#a58a90"], russet: ["#f5d3a8", "#e6ae82", "#c78f78", "#9d7681"], olive: ["#e6e1b8", "#d3c794", "#aba785", "#8a8788"], pale: ["#f6e8c8", "#e8cda0", "#c5a68c", "#9c8590"] };
export const reedDefs = Object.entries(PAL).flatMap(([n, c]) => ["l", "r"].map((s) => { const [a, b] = s === "l" ? [1, 0] : [0, 1], g = (id, p, q) => `<linearGradient id="${id}" x1="${a}" y1="1" x2="${b}" y2="0"><stop offset="0" stop-color="${p}"/><stop offset="1" stop-color="${q}"/></linearGradient>`; return g(`${n}-${s}-a`, c[0], c[1]) + g(`${n}-${s}-b`, c[2], c[3]); })).join("");
// 一片长叶：沿中脉分成亮、暗两半，从茎上斜出再向外舒展，叶尖不下垂
// 第二个返回值按任意中脉重画同一片叶子（atlas.mjs 要拉直的）
const replay = (r) => { const seen = []; return { r: () => { const v = r(); seen.push(v); return v; }, again: () => { let i = 0; return () => seen[i++]; } }; };
function blade(x, y, sg, len, w, a0, a1, pal, r) {
  const n = 22, P = [[x, y]]; for (let i = 1; i <= n; i++) { const a = lerp(a0, a1, Math.pow(i / n, 1.25)) * Math.PI / 180, [u, v] = P[i - 1]; P.push([u + Math.cos(a) * sg * len / n, v - Math.sin(a) * len / n]); }
  const once = replay(r); return { P, w, svg: bladeAlong(P, sg, w, pal, once.r), draw: (Q) => bladeAlong(Q, sg, w, pal, once.again()) };
}
function bladeAlong(P, sg, w, pal, r) {
  const n = P.length - 1, wd = (t) => w * Math.pow(Math.sin(Math.PI * Math.pow(t, .62) * .985 + .02), .8) + .15, U = [], D = []; P.forEach((p, i) => { const q = P[Math.min(n, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy), k = wd(i / n), nx = dy / l * sg, ny = -dx / l * sg; U.push([p[0] + nx * k, p[1] + ny * k]); D.push([p[0] - nx * k * .8, p[1] - ny * k * .8]); });
  const s = sg > 0 ? "r" : "l", rib = [...P].reverse(); let o = `<path d="${pathOf([...U, ...[...D].reverse()])}" fill="url(#${pal}-${s}-b)" stroke="#5d4c66" stroke-width=".55" stroke-opacity=".6"/><path d="${pathOf([...U, ...rib])}" fill="url(#${pal}-${s}-a)"/>`;
  o += line(P, (t) => .7 * (1 - t * .7), "#7a5c66", .55); for (const k of [.4, .72]) o += line(P.map((p, i) => [lerp(p[0], U[i][0], k), lerp(p[1], U[i][1], k)]).slice(2, -3), .3, "#a87c5e", .4);
  if (r() < .5) { const i = 6 + (r() * 9 | 0); o += line(U.slice(i, i + 5), .9, "#fffaf0", .75); } // 雨水的反光
  return o;
}
// 芦花：一根主轴，两侧密密的细穗；先暗后亮叠四层
function plume(x, y, dir, len, sg, r, k = 1) {
  const n = 16, A = [[x, y, dir]]; for (let i = 1; i <= n; i++) { const [u, v] = A[i - 1], a = dir + sg * 46 * Math.pow(i / n, 1.5) * Math.PI / 180; A.push([u + Math.cos(a) * len / n, v + Math.sin(a) * len / n, a]); }
  const T = [["#9a7f8c", .6], ["#c3a294", .75], ["#e4cbae", .9], ["#fdf3e0", .95]].map(([c, o]) => ({ c, o, d: "" })), N = Math.round(len * 1.15);
  for (let j = 0; j < N; j++) { const t = Math.pow(j / N, .95), m = t * n, i = Math.min(n - 1, m | 0), [ax, ay, a] = A[i], bx = lerp(ax, A[i + 1][0], m - i), by = lerp(ay, A[i + 1][1], m - i), s = j % 2 ? 1 : -1, L = len * .46 * k * Math.pow(Math.sin(Math.PI * (t * .8 + .16)), .9) * (.65 + r() * .55), a1 = a + s * (.5 + r() * .35) * (1 - t * .55), a2 = a + s * .12 + sg * .22, lit = clamp((Math.cos(a1 + .8) + 1) / 2 + (r() - .5) * .5);
    for (let q = 0; q < 9; q++) { const u = (q + r() * .8) / 9, x1 = bx + Math.cos(lerp(a1, a2, u * .6)) * L * u, y1 = by + Math.sin(lerp(a1, a2, u * .6)) * L * u, b = lerp(a1, a2, u) + (r() - .5) * .8, l = 3.4 + r() * 4.2, h = .55 + r() * .5, X = Math.cos(b), Y = Math.sin(b); const z = clamp(Math.floor((lit * .75 + r() * .5) * 3.4), 0, 3);
      T[z].d += `M${f1(x1)} ${f1(y1)}Q${f1(x1 + X * l * .5 - Y * h)} ${f1(y1 + Y * l * .5 + X * h)} ${f1(x1 + X * l)} ${f1(y1 + Y * l)}Q${f1(x1 + X * l * .5 + Y * h)} ${f1(y1 + Y * l * .5 - X * h)} ${f1(x1)} ${f1(y1)}Z`; } }
  return line(A.map(([u, v]) => [u, v]), (t) => 1.2 * (1 - t * .7), "#a48a8a", .7) + T.map((v) => `<path d="${v.d}" fill="${v.c}" opacity="${v.o}"/>`).join("");
}
// 一株：[根 x, 根 y, 高, 顶端偏移, 色, 有没有芦花, 粗细]
export function reed(v, seed, zone) { const { blades, stalk, plume, k, draw } = reedParts(v, seed, zone), pick = (f) => blades.filter((b) => b.front === f).map((b) => b.svg).join(""); return pick(0) + draw(stalk) + (plume?.svg ?? "") + pick(1); }
export function reedParts([x, y, h, lean, pal, head = 1, k = 1], seed, zone = () => true) {
  const r = rng(seed * 31 + 7), sg = lean < 0 ? -1 : 1, P = []; HANDS.amp = .2; for (let i = 0; i <= 24; i++) { const t = i / 24; P.push([x + lean * Math.pow(t, 1.9), y - h * t]); }
  const blades = []; const m = Math.max(4, Math.round(h / 92));
  for (let i = 0; i < m; i++) { const t = lerp(.2, .84, (i + r() * .75) / m), p = P[Math.round(t * 24)], s = r() < .16 ? (i % 2 ? -sg : sg) : i % 2 ? sg : -sg, len = (84 + r() * 96) * k * lerp(1.1, .74, t); let a1 = r() < .22 ? -8 + r() * 14 : 18 + r() * 34, L = len; while (L > 40 && !zone(p[0] + s * L * .86, p[1] - L * .55)) { L *= .85; a1 += 8; } if (L < 45) continue; const b = blade(p[0], p[1], s, L, (2.7 + r() * 1.7) * k, 60 + r() * 20, a1, r() < .72 ? pal : ["straw", "olive", "russet"][r() * 3 | 0], r); blades.push({ ...b, t, front: r() < .45 ? 0 : 1 }); }
  const draw = (P) => { const amp = HANDS.amp; HANDS.amp = .2; let o = line(P, (t) => (3.6 - 2 * t) * k, "#6a5872") + line(P.map(([u, v]) => [u + .6 * k, v]), (t) => (2.1 - 1.2 * t) * k, PAL[pal][1]) + line(P.map(([u, v]) => [u + 1.1 * k, v]), (t) => (.8 - .4 * t) * k, "#fbeccb", .85);
  for (const t of [.22, .4, .57, .74]) { const p = P[Math.round(t * 24)]; o += `<path d="M${f1(p[0] - 2 * k)} ${f1(p[1])}q${2 * k} 1.4 ${4 * k} 0" fill="none" stroke="#5d4a62" stroke-width=".9" opacity=".8"/>`; } HANDS.amp = amp; return o; };
  const e = P[24], d = P[21], dir = Math.atan2(e[1] - d[1], e[0] - d[0]), top = head ? { svg: plume(e[0], e[1] + 3, dir, (84 + r() * 34) * k * head, sg, r, 1), at: [e[0], e[1] + 3], dir } : null; HANDS.amp = 1; return { blades, stalk: P, plume: top, k, draw };
}
// 栈桥：横铺的木板，从右侧伸进水里
export function dock() {
  const r = rng(12), x0 = 1140, yb = (x) => 699 - (x - x0) * .012, yf = (x) => 722 - (x - x0) * .004, sk = -14; HANDS.amp = .35; let o = "";
  for (const x of [1160, 1290, 1424]) o += `<path d="M${x} 726L${x + 1} 800h12L${x + 12} 726z" fill="#5b5270"/><path d="M${x + 8} 726L${x + 8} 799h5L${x + 12} 726z" fill="#c9a183" opacity=".8"/><path d="M${x - 1} 724h15v9q-8 4 -15 0z" fill="#3e3a58" opacity=".6"/>`; // 桩
  for (let x = x0; x < 1450;) { const w = 24 + r() * 9, c = ["#c9ad9b", "#bd9f93", "#d4b9a2", "#b3988f"][r() * 4 | 0], e = r() * 3, q = [[x, yb(x)], [x + w - 1.4, yb(x + w)], [x + w - 1.4 + sk, yf(x) + e], [x + sk, yf(x) + e]];
    o += `<path d="M${q.map((p) => p.map(f1).join(" ")).join("L")}Z" fill="${c}"/>`;
    for (let i = 0; i < 6; i++) { const u = r() * .9 + .05, a = [lerp(x, x + w, u), yb(x) + 1 + r() * 8], b = [a[0] + sk * .6, a[1] + 10 + r() * 5]; o += line([a, [(a[0] + b[0]) / 2 + .6, (a[1] + b[1]) / 2], b], .5, r() < .4 ? "#f7e6d0" : "#7d6473", .6); }
    o += `<path d="M${f1(q[3][0])} ${f1(q[3][1])}L${f1(q[2][0])} ${f1(q[2][1])}v7.5L${f1(q[3][0])} ${f1(q[3][1] + 7.5)}Z" fill="#6d5b74"/><path d="M${f1(q[3][0])} ${f1(q[3][1])}L${f1(q[2][0])} ${f1(q[2][1])}v1.3L${f1(q[3][0])} ${f1(q[3][1] + 1.3)}Z" fill="#f6dfc3" opacity=".9"/><circle cx="${f1(x + w / 2 + sk * .8)}" cy="${f1(yf(x) - 4)}" r=".8" fill="#4a4059"/>`;
    if (r() < .6) o += `<ellipse cx="${f1(x + w / 2 - 6)}" cy="${f1(712 + r() * 5)}" rx="${f1(6 + r() * 5)}" ry="1.5" fill="#fff" opacity=".5"/>`; // 积水反光
    x += w; }
  o += `<path d="M${x0 - 12} 731H1450v5H${x0 - 8}z" fill="#4b4362" opacity=".8"/>`; HANDS.amp = 1; return o;
}
// 荷叶伞：叶柄从栈桥后面长出来，弯到松鼠头顶
export const LEAF = { x: 1256, y: 549, rx: 112, ry: 31 };
export const stemLine = () => catmull([[1356, 794], [1352, 700], [1338, 620], [1304, 566], [1262, 548]], false, 16);
export function leafStem() { HANDS.amp = .2; const p = stemLine(), o = line(p, (t) => 5.4 - 2 * t, "#5f6262") + line(p.map(([x, y]) => [x + 1, y - .4]), (t) => 2.6 - t, "#a9a878") + line(p.map(([x, y]) => [x + 1.8, y - .5]), .8, "#eee6bd", .8); HANDS.amp = 1; return o; }
export const leafDefs = `<radialGradient id="lf" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${LEAF.x} ${LEAF.y - 8}) scale(${LEAF.rx * 1.05} ${LEAF.ry * 1.35})"><stop offset="0" stop-color="#e2dda6"/><stop offset=".42" stop-color="#c9c68c"/><stop offset=".74" stop-color="#dabd82"/><stop offset="1" stop-color="#dfa06a"/></radialGradient>`;
export function leaf(dripping = true) {
  const { x, y, rx, ry } = LEAF, r = rng(23), hub = [x + 2, y - 9], n = 144, W = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = Math.sin(a * 7 + .8) * .035 + Math.sin(a * 11 + 2) * .022, up = Math.sin(a * 5 + 1) * 3.2 + Math.sin(a * 9) * 1.8; W.push([x + Math.cos(a) * rx * (1 + w), y + Math.sin(a) * ry * (1 + w) + up - Math.cos(a) * 5, a]); }
  const at = (a) => W[((Math.round(a / 6.2832 * n) % n) + n) % n], rim = "M" + W.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L") + "Z"; HANDS.amp = .25;
  let o = `<path d="${rim}" transform="translate(0 5)" fill="#6d6a5e"/><path d="${rim}" fill="url(#lf)" stroke="#5e5560" stroke-width=".8" stroke-opacity=".75"/>`;
  const V = 19; for (let i = 0; i < V; i++) { const a = (i + r() * .3) / V * 6.2832, e = at(a), b = at(a + .3 * (1)), m = [lerp(hub[0], e[0], .55), lerp(hub[1], e[1], .55) - 2.5];
    o += `<path d="M${hub.map(f1)}Q${m.map(f1)} ${f1(e[0])} ${f1(e[1])}L${f1(lerp(e[0], b[0], .5))} ${f1(lerp(e[1], b[1], .5))}Z" fill="${Math.cos(a) > -.1 ? "#7f8158" : "#6f7560"}" opacity=".38"/>`; // 脉旁的暗面
    const c = catmull([hub, m, [e[0], e[1]]], false, 10); o += line(c, (t) => 1.5 - 1.1 * t, "#f4edc0", .85) + line(c.map(([u, v]) => [u - .8, v + .7]), .5, "#6f6a55", .5);
    for (const s of [-1, 1]) { const q = at(a + s * .12), p0 = [lerp(hub[0], e[0], .62), lerp(hub[1], e[1], .62) - 1.6]; o += line([p0, [lerp(p0[0], q[0], .5), lerp(p0[1], q[1], .5) - .6], [q[0], q[1]]], .7, "#efe3b0", .6); } }
  for (let i = 0; i < 26; i++) { const p = W[r() * n | 0], k = .82 + r() * .16; o += `<ellipse cx="${f1(lerp(hub[0], p[0], k))}" cy="${f1(lerp(hub[1], p[1], k))}" rx="${f1(1.5 + r() * 5)}" ry="${f1(.8 + r() * 1.6)}" fill="${r() < .5 ? "#b8683f" : "#8d5b48"}" opacity="${(.25 + r() * .35).toFixed(2)}"/>`; } // 枯斑
  o += W.filter((_, i) => i % 1 === 0 && W[i][2] > .1 && W[i][2] < 3.05).length ? line(W.slice(4, 70).map(([u, v]) => [u, v - .4]), 1.5, "#fbe6b8", .85) : "";
  for (let i = 0; i < 22; i++) { const a = r() * 6.28, k = Math.sqrt(r()) * .8, X = hub[0] + Math.cos(a) * rx * k, Y = hub[1] + 6 + Math.sin(a) * ry * k * .8, R = .9 + r() * 1.8; o += `<ellipse cx="${f1(X)}" cy="${f1(Y)}" rx="${f1(R * 1.3)}" ry="${f1(R * .8)}" fill="#f7fbf2" opacity=".72"/><ellipse cx="${f1(X - R * .3)}" cy="${f1(Y + R * .4)}" rx="${f1(R)}" ry="${f1(R * .35)}" fill="#6f7a62" opacity=".5"/>`; } // 水珠
  if (dripping) for (const [i, dy] of [[12, 3], [24, 15], [37, 4], [52, 26], [60, 3]]) { const p = W[i], Y = p[1] + 5 + dy; o += `<path d="M${f1(p[0])} ${f1(Y - 5)}q3 5 0 7.6q-3 -2.6 0 -7.6z" fill="#e9f0f4" stroke="#7f8fa3" stroke-width=".5" opacity=".95"/>`; } // 叶缘滴水
  HANDS.amp = 1; return o;
}
// 白天的同心圈：亮圈压一道淡影，近大远小
export function dayRings(n, seed, skip, fix) { HANDS.amp = 0; const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { let t = Math.pow(r(), .75), y = lerp(SHORE + 14, 812, t), x = r() * 1440; if (fix) { [x, y] = fix; t = .8; } if (skip(x, y)) continue; const M = fix ? fix[2] : lerp(6, 36, t) * (.6 + r() * .7), m = 2 + (r() * 3 | 0); for (let j = 0; j < m; j++) for (const [dy, c, a] of [[.9, "#6f8198", .42], [0, "#ffffff", .92]]) { const R = M * (1 - j / m * .78), k0 = r() * 6.28; for (let g = 0; g < 3; g++) { const p = []; for (let k = 0; k <= 12; k++) { const u = k0 + g * 2.09 + k / 12 * 1.65; p.push([x + Math.cos(u) * R, y + dy + Math.sin(u) * R * .24]); } s += line(p, (u) => lerp(.6, 1.15, t) * Math.sin(u * 3.14) + .1, c, (a * lerp(.6, 1, t)).toFixed(2)); } } if (!fix && r() < .45) s += `<path d="M${f1(x)} ${f1(y - 4 - 6 * t)}q1.2 3 0 5q-1.2 -2 0 -5z" fill="#fff" stroke="#8596ab" stroke-width=".3"/>`; } HANDS.amp = 1; return s; }
// 水面上的几片细长黄叶
export function floats(list) { const r = rng(61); HANDS.amp = .2; const o = list.map(([x, y, a, k, pal]) => { const n = 12, w = 3.2, U = [], D = [], M = []; for (let i = 0; i <= n; i++) { const t = i / n, X = -15 + 30 * t, Y = Math.sin(t * 3.14) * -2.4, q = w * Math.pow(Math.sin(3.14 * Math.pow(t, .8)), .9); M.push([X, Y]); U.push([X, Y - q]); D.push([X, Y + q]); } return `<g transform="translate(${x} ${y}) scale(${k} ${k * .62}) rotate(${a})"><path d="${pathOf([...U, ...[...D].reverse()])}" transform="translate(0 3)" fill="#5b6880" opacity=".35"/><path d="${pathOf([...U, ...[...D].reverse()])}" fill="${PAL[pal][2]}" stroke="#6a5060" stroke-width=".5"/><path d="${pathOf([...U, ...[...M].reverse()])}" fill="${PAL[pal][r() < .5 ? 0 : 1]}"/>${line(M, .5, "#8a6258", .7)}</g>`; }).join(""); HANDS.amp = 1; return o; }
// 排布：左侧、右侧（根在 800 以上的站在栈桥后面）、远处虚化的一排；zone 为苇叶可以伸到的地方
export const zone = (x, y) => !(y > 140 && y < 575 && x > 380 && x < 1064) && !(y < 72 && (x < 215 || x > 1140)) && !(x > 640 && x < 800 && y > 735) && !(x > 1140 && x < 1380 && y > 500 && y < 715);
export const L = [[34, 850, 700, -12, "straw", 1.1], [92, 856, 610, 46, "russet", 1], [138, 850, 690, 58, "straw", 1.05], [186, 858, 520, 66, "olive", 0], [214, 852, 560, 84, "straw", 1], [256, 860, 420, 54, "russet", .95], [-6, 850, 540, -8, "olive", 0], [298, 862, 300, 30, "straw", .85, .85], [64, 860, 430, 24, "olive", 0], [344, 866, 210, 44, "russet", .7, .75]];
export const RR = [[1412, 850, 690, 8, "straw", 1.1], [1352, 846, 700, -44, "russet", 1], [1300, 788, 604, -74, "straw", 1, .95], [1440, 850, 540, 14, "olive", 0], [1236, 784, 522, -70, "straw", .95, .9], [1386, 846, 580, -20, "straw", 1], [1180, 782, 370, -62, "russet", .85, .85], [1146, 778, 254, -44, "straw", .7, .75]];
// 手机只看得到栈桥那一角，换几株矮的，顶端留在简介下面
export const PHONE = [[1416, 790, 372, 4, "straw", .95, .95], [1336, 788, 316, -30, "russet", .85, .9], [1232, 786, 268, -26, "olive", 0, .85], [1172, 784, 300, -44, "straw", .8, .85], [1108, 782, 214, -36, "russet", .7, .8]];
export const far = (q) => [[20, 0], [70, 30], [130, 60], [196, 44], [250, 70], [312, 24], [352, 10], [1088, -30], [1140, -46], [1204, -50], [1266, -30], [1330, -46], [1390, 10], [1432, 20]].map(([x, lean], i) => reed([x, 700 + q() * 14, 200 + q() * 210, lean, ["pale", "straw"][i % 2], .85, .7], 300 + i, zone)).join("");
