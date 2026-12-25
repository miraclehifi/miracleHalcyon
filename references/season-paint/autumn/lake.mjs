// 12 秋雨：雨夜的湖。水面倒影、同心涟漪、小船、纸灯；坐标为页面像素
import { catmull, brush, pathOf, rng, lerp, clamp, HANDS } from "./lib.mjs";
export const SHORE = 672, BOAT = { x: 832, y: 726 }, LAMP = { x: 852, y: 655 }; // BOAT：船左端、吃水线；LAMP：灯心
const B = (a) => a.map(([x, y, k]) => [BOAT.x + x, BOAT.y + y, k]), cv = (a, n = 12) => catmull(B(a), false, n), line = (p, w, c, op = 1) => `<path d="${brush(p, typeof w === "function" ? w : () => w)}" fill="${c}" opacity="${op}"/>`;
const mixPts = (a, b, t) => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);
const NEAR = cv([[2, -30], [40, -14], [100, -7], [160, -11], [206, -26]]), FAR = cv([[2, -30], [44, -25], [100, -21], [160, -21], [206, -26]]), KEEL = cv([[16, 1], [48, 9], [102, 12], [156, 9], [192, 1]]);
const warm = `<linearGradient id="wl" gradientUnits="userSpaceOnUse" x1="${BOAT.x}" y1="0" x2="${BOAT.x + 206}" y2="0"><stop offset="0" stop-color="#ffd28a" stop-opacity=".95"/><stop offset=".3" stop-color="#f0a75e" stop-opacity=".6"/><stop offset=".65" stop-color="#b0705a" stop-opacity=".22"/><stop offset="1" stop-color="#7a5a78" stop-opacity="0"/></linearGradient>`;
export const boatDefs = warm + `<radialGradient id="pl" cx=".5" cy=".55" r=".62"><stop offset="0" stop-color="#fffbe6"/><stop offset=".4" stop-color="#ffe3a0"/><stop offset=".78" stop-color="#f7b35c"/><stop offset="1" stop-color="#cf7440"/></radialGradient><linearGradient id="hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a5470"/><stop offset=".55" stop-color="#473d5e"/><stop offset="1" stop-color="#272944"/></linearGradient>`;
// 船身后半：远侧船帮、船舱
export function boatBack() {
  HANDS.amp = .25; const r = rng(5), inside = pathOf([...FAR, ...[...NEAR].reverse()]);
  let o = `<path d="${pathOf([...FAR.map(([x, y]) => [x, y - 3]), ...[...FAR].reverse()])}" fill="#5c4a68"/>` + `<path d="${inside}" fill="#2b2740"/><path d="${inside}" fill="url(#wl)" opacity=".62"/>`;
  for (let i = 1; i < 4; i++) o += line(mixPts(FAR, NEAR, i / 4.4), .5, "#1d1b30", .55); // 舱板
  for (const x of [56, 112, 160]) o += `<path d="${pathOf(B([[x, -23], [x + 9, -23], [x + 13, -10], [x + 3, -9]]))}" fill="#7a5c66" opacity=".85"/>`; // 横座
  o += line(FAR.map(([x, y]) => [x, y - 3.4]), (t) => 1.7 * (1 - t * .5), "url(#wl)", 1);
  for (let i = 0; i < 5; i++) o += line(FAR.slice(4 + i * 8, 12 + i * 8).map(([x, y]) => [x, y - 1.6 + r()]), .45, "#2a2440", .6);
  HANDS.amp = 1; return o;
}
// 船身前半：近侧船板，盖住小影子的脚
export function boatFront() {
  HANDS.amp = .3; const r = rng(9), hull = pathOf([...NEAR, ...[...KEEL].reverse()]);
  let g = `<path d="${hull}" fill="url(#hull)"/>`;
  for (let k = 0; k < 4; k++) { const a = mixPts(NEAR, KEEL, k / 4 + .03), b = mixPts(NEAR, KEEL, (k + 1) / 4); g += `<path d="${pathOf([...a, ...[...b].reverse()])}" fill="${["#5f4e68", "#4b4160", "#3a3654", "#2b2b47"][k]}" opacity=".75"/>`; }
  for (let i = 0; i < 46; i++) { const k = r(), s = (r() * 36) | 0, n = 5 + (r() * 9 | 0), p = mixPts(NEAR, KEEL, k).slice(s, s + n); if (p.length > 2) g += line(p, (t) => .75 * Math.sin(t * 3.14), r() < .45 ? "#a98a90" : "#241f3a", .25 + r() * .3); } // 木纹
  for (let k = 1; k < 4; k++) g += line(mixPts(NEAR, KEEL, k / 4), .9, "#1f1c33", .85) + line(mixPts(NEAR, KEEL, k / 4 + .045), .45, "#b08d8c", .5);
  for (const i of [7, 17, 28, 39]) for (let k = 0; k < 4; k++) { const p = mixPts(NEAR, KEEL, (k + .5) / 4)[i]; g += `<circle cx="${p[0]}" cy="${p[1]}" r=".65" fill="#1b1930"/><circle cx="${p[0] + .3}" cy="${p[1] - .4}" r=".35" fill="#d6a98c" opacity=".7"/>`; }
  g += `<path d="${hull}" fill="url(#wl)" opacity=".24"/>` + line(KEEL.map(([x, y]) => [x, y - 1]), 3.2, "#15182c", .7);
  const rim = [...NEAR.map(([x, y]) => [x, y - 2.6]), ...[...NEAR].reverse().map(([x, y]) => [x, y + 1.6])];
  let o = g + `<path d="${pathOf(rim)}" fill="#775b69"/>` + line(NEAR.map(([x, y]) => [x, y - 1.9]), (t) => 1.9 * (1 - .75 * t), "url(#wl)") + line(NEAR.map(([x, y]) => [x, y + 1.7]), .9, "#1d1a30", .8);
  o += `<path d="${pathOf(B([[-3, -37], [4, -38], [9, -28], [17, 2], [11, 0], [2, -26]]))}" fill="#6b5264"/><path d="${pathOf(B([[-3, -37], [1, -37.6], [6, -26], [13, 0], [11, 0], [2, -26]]))}" fill="#f2b673" opacity=".85"/>`; // 船头立木
  HANDS.amp = 1; return o;
}
// 弯杆与纸灯
export function lantern() {
  HANDS.amp = .15; const { x, y } = LAMP, pole = catmull([[BOAT.x + 7, BOAT.y - 30], [BOAT.x + 1, BOAT.y - 66], [BOAT.x + 4, BOAT.y - 92], [x - 6, y - 32], [x, y - 25]], false, 14), W = 11.5, H = 14.5, R = (t) => W * Math.sqrt(Math.max(0, 1 - Math.pow(t, 2) * .62));
  let o = line(pole, (t) => 2.7 - 1.5 * t, "#3a3350") + line(pole.map(([a, b]) => [a + .6, b - .1]), (t) => .9 - .5 * t, "#e8a868", .8) + `<path d="M${x} ${y - 25}V${y - 17}" stroke="#4a3d50" stroke-width=".8"/>`;
  const L = [], Q = []; for (let i = 0; i <= 14; i++) { const t = -1 + i / 7; L.push([x - R(t), y + t * H]); Q.push([x + R(t), y + t * H]); }
  o += `<path d="${pathOf([...L, ...Q.reverse()])}" fill="url(#pl)"/>`;
  for (let i = 1; i < 9; i++) { const t = -1 + i / 4.5, w = R(t); o += `<path d="M${x - w} ${y + t * H}Q${x} ${y + t * H + 2.6} ${x + w} ${y + t * H}" fill="none" stroke="#c0713e" stroke-width=".5" opacity=".62"/>`; }
  o += `<path d="M${x - 3} ${y - 3}q3 -5 6 0q1 6 -3 7q-4 -1 -3 -7z" fill="#fffdf0" opacity=".85" filter="url(#b2)"/>`;
  for (const s of [-1, 1]) { const w = R(1) + .8, yy = y + s * (H + .8); o += `<path d="M${x - w} ${yy - 1.4}h${2 * w}v2.8h${-2 * w}z" fill="#4c3546"/><path d="M${x - w} ${yy - 1.4}h${2 * w}v.8h${-2 * w}z" fill="#d18e5e" opacity=".8"/>`; }
  o += `<path d="M${x} ${y + H + 2}v5" stroke="#a8503c" stroke-width="1"/><path d="M${x - 1.6} ${y + H + 7}h3.2l.8 8h-4.8z" fill="#b8583e"/>`; HANDS.amp = 1; return o;
}
const ring = (x, y, R, a, c, w, r) => { let s = ""; const seg = 3 + (r() * 3 | 0), o = r() * 6.28; for (let i = 0; i < seg; i++) { const t0 = o + i / seg * 6.28, t1 = t0 + 6.28 / seg * (.45 + r() * .45), p = []; for (let k = 0; k <= 10; k++) { const t = lerp(t0, t1, k / 10); p.push([x + Math.cos(t) * R, y + Math.sin(t) * R * .24]); } s += `<path d="${brush(p, (u) => w * Math.sin(u * 3.14) + .12)}" fill="${c}" opacity="${a.toFixed(2)}"/>`; } return s; };
// 雨点荡开的同心圈：近处大、远处小，灯边偏暖
export function rings(n, seed, lit, skip, fix) { HANDS.amp = 0; const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) { let t = Math.pow(r(), .8), y = lerp(SHORE + 16, 812, t), x = r() * 1440; if (fix) { [x, y] = fix; t = (y - SHORE - 16) / 124; } if (skip(x, y)) continue; const k = lit(x, y), M = lerp(7, 34, t) * (fix ? 1.5 : .6 + r() * .7), m = fix ? 4 : 2 + (r() * 3 | 0); for (let j = 0; j < m; j++) s += ring(x, y, M * (1 - j / m * .8), (.26 + .5 * k) * (1 - j * .08), k > .28 ? "#ffd99a" : "#a9badf", lerp(.6, 1.25, t), r); if (!fix && r() < .4) s += `<path d="M${x} ${y - 4 - 5 * t}q1.1 3 0 4.6q-1.1 -1.6 0 -4.6z" fill="${k > .28 ? "#ffe8bd" : "#c6d3ee"}" opacity="${.5 + .4 * k}"/>`; } HANDS.amp = 1; return s; }
// 灯在水里的倒影：一截一截的横向光斑，越往下越散
export function gleam(x, y0, y1, w, seed, op = 1) { const r = rng(seed); let s = ""; for (let y = y0; y < y1; y += 2.2 + r() * 2) { const t = (y - y0) / (y1 - y0), q = w * (.45 + t * .9) * (.4 + r() * .8), dx = (r() - .5) * w * (.3 + t * 1.1); const h = .5 + r() * .75, X = x + dx; s += `<path d="M${(X - q * 1.25).toFixed(1)} ${y.toFixed(1)}Q${X.toFixed(1)} ${(y - h * 2).toFixed(1)} ${(X + q * 1.25).toFixed(1)} ${(y + .3).toFixed(1)}Q${(X + q * .2).toFixed(1)} ${(y + h * 2).toFixed(1)} ${(X - q * 1.25).toFixed(1)} ${y.toFixed(1)}Z" filter="url(#b1)" fill="${r() < .4 ? "#fff0c4" : "#f8bd68"}" opacity="${(op * (1 - t * .78) * (.5 + r() * .5)).toFixed(2)}"/>`; } return s; }
export const clampLit = clamp;
