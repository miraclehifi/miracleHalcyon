// 树枝的形状（reader-post-detail.md"两侧树枝"）：纯函数，坐标以左侧为准（x = 0 为屏幕边缘，向纸张方向增大），右侧由调用方镜像。
// 设计稿 05b–05d 由同一算法生成
export interface Blocked {
  x0: number;
  x1: number;
  bottom: number;
}
export interface Branch {
  d: string;
  points: [number, number][];
  depth: number;
  parent: number; // 所属枝条的序号，-1 为从屏幕边缘长出
  from: number; // 从所属枝条的第几个折点分出
  width: number;
  at: number; // 开始生长的时间（秒）
  duration: number;
}
export interface Leaf {
  x: number;
  y: number;
  angle: number;
  size: number;
  tone: number; // 0–2，对应三种淡绿
  at: number; // 枝条长到这里的时间，叶子不能更早
  branch: number; // 所在枝条的序号
  step: number; // 长在第几个折点
}
// 近乎水平、周围空着的位置，居民可以站上去
export interface PerchSpot {
  branch: number;
  step: number;
  angle: number;
  at: number; // 枝条长到这里的时间
}
export interface Plant {
  branches: Branch[];
  leaves: Leaf[];
}

export const TONES = 3;
const STEP = 6; // 每步长度
const SPEED = 150; // 每秒长度
const WIDTHS = [2, 1.4, 1]; // 主枝、一级、二级分枝
const GIRTH = [
  [6, 1.6],
  [3.4, 1.1],
  [2, 0.8],
]; // 各级枝条根部与梢头的粗细
const HOME_SEEDS = { left: "s110", right: "s144" }; // 设计稿 01–16 选定的形状
const RAD = Math.PI / 180;
const FIRST_LEAVES = 0.3;
const DROP_WITHIN = 110;
const DROP_MIN = 6;
const DROP_MAX = 14;
const PERCH_ANGLE = 22;
const PERCH_ROOM = 60; // 与文字区的距离
const PERCH_GAP = 150;
const PERCHES = 3; // 每侧最多
const SEAT = 6; // 站立处前后各几步要平

// 由文字得到固定的随机数序列（FNV-1a + mulberry32）
export function seeded(text: string): () => number {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function leavesDue(progress: number, total: number): number {
  return Math.min(total, Math.ceil(total * (FIRST_LEAVES + ((1 - FIRST_LEAVES) * progress) / 100)));
}

// 点击时脱落的叶子：附近的全落，太少补最近的，太多只取最近的；由近到远
export function nearestLeaves<T extends { x: number; y: number }>(leaves: T[], x: number, y: number): T[] {
  const ranked = leaves.map((leaf) => ({ leaf, distance: Math.hypot(leaf.x - x, leaf.y - y) })).sort((a, b) => a.distance - b.distance);
  const within = ranked.filter(({ distance }) => distance <= DROP_WITHIN).length;
  return ranked.slice(0, Math.min(DROP_MAX, Math.max(DROP_MIN, within))).map(({ leaf }) => leaf);
}

// 折线各段中点相连的平滑曲线
export function smooth(points: [number, number][]): string {
  const at = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let d = `M${at(...points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    d += `Q${at(x, y)} ${at((x + nx) / 2, (y + ny) / 2)}`;
  }
  return `${d}L${at(...points[points.length - 1])}`;
}

// 该处枝条的朝向（度），取前后两个折点，不受单步抖动影响
export function headingAt(points: [number, number][], step: number): number {
  const [x0, y0] = points[Math.max(0, step - 2)];
  const [x1, y1] = points[Math.min(points.length - 1, step + 2)];
  return Math.atan2(y1 - y0, x1 - x0) / RAD;
}

// 枝条由粗到细，带一点起伏的节；t 为从根部到梢头的比例
export function girth(depth: number, t: number): number {
  const [root, tip] = GIRTH[depth];
  return (root + (tip - root) * t ** 0.8) * (1 + 0.08 * Math.sin(t * 60 + depth));
}
export function bark(points: [number, number][], depth: number): string {
  const last = points.length - 1;
  const upper: [number, number][] = [];
  const lower: [number, number][] = [];
  for (let i = 0; i <= last; i = i < last ? Math.min(last, i + 2) : i + 1) {
    const [x0, y0] = points[Math.max(0, i - 1)];
    const [x1, y1] = points[Math.min(last, i + 1)];
    const half = girth(depth, i / last) / 2 / (Math.hypot(x1 - x0, y1 - y0) || 1);
    const [x, y] = points[i];
    upper.push([x + (y1 - y0) * half, y - (x1 - x0) * half]);
    lower.unshift([x - (y1 - y0) * half, y + (x1 - x0) * half]);
  }
  return `${smooth(upper)}L${smooth(lower).slice(1)}Z`;
}

// 该处前后一小段里最大的高低差
const roughness = (points: [number, number][], step: number) =>
  Math.max(...points.slice(Math.max(0, step - SEAT), step + SEAT + 1).map(([, y]) => Math.abs(y - points[step][1])));

// 越平、枝条越粗、头顶越空越好；彼此隔开，周围不碰文字、不贴边
export function perchSpots(branches: Branch[], text: Blocked | null, width: number, height: number): PerchSpot[] {
  const crossed = (branch: number, x: number, y: number) =>
    branches.some(({ points }, i) => i !== branch && points.some(([px, py]) => Math.abs(px - x) < 24 && py < y - 5 && py > y - 50));
  const found: (PerchSpot & { x: number; y: number; score: number; good: boolean })[] = [];
  branches.forEach(({ points, depth, at, duration }, branch) => {
    for (let step = 4; step < points.length - 3; step++) {
      const [x, y] = points[step];
      const angle = headingAt(points, step);
      if (Math.abs(angle) > PERCH_ANGLE || x < 40 || x > width - PERCH_ROOM || y < PERCH_ROOM + 20 || y > height - PERCH_ROOM) continue;
      if (text && x > text.x0 - PERCH_ROOM && x < text.x1 + PERCH_ROOM && y < text.bottom + PERCH_ROOM) continue;
      const rough = roughness(points, step);
      const good = depth < 2 && rough < 9 && !crossed(branch, x, y);
      found.push({ branch, step, angle, at: at + (duration * step) / (points.length - 1), x, y, good, score: Math.abs(angle) + rough * 2 + depth * 12 });
    }
  });
  const chosen: typeof found = [];
  for (const spot of found.sort((a, b) => Number(b.good) - Number(a.good) || a.score - b.score)) {
    if (chosen.length && !spot.good) break; // 细枝、斜坡、头顶有枝条穿过的，只在没有更好的时候用
    if (chosen.length < PERCHES && chosen.every(({ x, y }) => Math.hypot(x - spot.x, y - spot.y) > PERCH_GAP)) chosen.push(spot);
  }
  return chosen.map(({ branch, step, angle, at }) => ({ branch, step, angle, at }));
}

// 首页的枝条：形状固定（设计稿 01–16），窗口尺寸不合适时换下一个种子——整个留在底线以上，右侧上面那根主枝要有一段平缓处给居民站
export function growHomeBranches(width: number, height: number, blocked: Blocked | null, side: "left" | "right"): Plant {
  const grow = (extra: string) => growBranches(width, height, blocked, seeded(HOME_SEEDS[side] + extra));
  const suits = ({ branches }: Plant) =>
    branches.every(({ points }) => points.every(([, y]) => y < height - 28)) &&
    (side === "left" ||
      branches.some(
        ({ points, depth }) =>
          depth === 0 && points[0][1] < height * 0.7 && points.some(([x], step) => step > SEAT && step < points.length - SEAT && x > 100 && x < width * 0.8 && roughness(points, step) < 6),
      ));
  for (let i = 0; i < 80; i++) {
    const plant = grow(i ? `-${i}` : "");
    if (suits(plant)) return plant;
  }
  return grow("");
}

export function growBranches(width: number, height: number, blocked: Blocked | null, random: () => number): Plant {
  const jitter = (range: number) => (random() * 2 - 1) * range;
  const free = (x: number, y: number) =>
    x > -12 && x < width - 24 && y > 12 && y < height + 8 && !(blocked && x > blocked.x0 && x < blocked.x1 && y < blocked.bottom);
  const reach = Math.min(680, Math.max(300, width * 1.35));
  const branches: Branch[] = [];
  const leaves: (Leaf & { order: number })[] = [];
  // 所在枝条在循环结束时才放进 branches，序号就是当前长度
  const addLeaf = (x: number, y: number, angle: number, at: number, step: number) =>
    leaves.push({ x, y, angle, size: 11 + random() * 8, tone: Math.floor(random() * TONES), at, branch: branches.length, step, order: at + random() * 2.5 });

  // from：起始方向；home：大致朝向，枝条围着它左右摆成连续的 S 形
  const queue = [
    { x: -6, y: height * (0.9 + jitter(0.05)), from: -30, home: -48 + jitter(6), length: reach, depth: 0, parent: -1, step: 0, at: 0 },
    { x: -6, y: height * (0.5 + jitter(0.07)), from: -5, home: -20 + jitter(8), length: reach * 0.62, depth: 0, parent: -1, step: 0, at: 0.7 },
  ];
  for (const { from, home, length, depth, parent, step, at: begin, ...start } of queue) {
    let { x, y } = start;
    let angle = from;
    const main = depth === 0;
    const steps = Math.round(length / STEP);
    const swing = main ? 34 + random() * 14 : 40 + random() * 22; // 摆动角度
    const wave = (main ? 230 + random() * 90 : 120 + random() * 70) / STEP; // 一个 S 的长度
    let turn = random() < 0.5 ? 0 : Math.PI;
    let side = random() < 0.5 ? 1 : -1;
    let fork = (main ? 12 : 9) + Math.floor(random() * 7);
    const points: [number, number][] = [[x, y]];
    for (let i = 1; i <= steps; i++) {
      turn += ((Math.PI * 2) / wave) * (0.75 + random() * 0.5);
      const aim = home + Math.sin(turn) * swing * Math.min(1, i / 8 + 0.2);
      angle += (aim - angle) * 0.2; // 慢慢转向，不出现折角
      const nx = x + Math.cos(angle * RAD) * STEP;
      const ny = y + Math.sin(angle * RAD) * STEP;
      if (!free(nx, ny)) break;
      [x, y] = [nx, ny];
      points.push([x, y]);
      const at = begin + (i * STEP) / SPEED;
      if (i === fork && depth < WIDTHS.length - 1 && i < steps - 4) {
        side = -side;
        fork = i + 11 + Math.floor(random() * 9);
        // 先顺着原来的方向滑出，再弯开
        queue.push({ x, y, from: angle + side * 14, home: angle + side * (36 + random() * 24), length: (steps - i) * STEP * (0.45 + random() * 0.27), depth: depth + 1, parent: branches.length, step: i, at });
      } else if (i > 4 && (!main || i > steps * 0.55) && random() < 0.24) {
        addLeaf(x, y, angle + (random() < 0.5 ? 1 : -1) * (38 + random() * 24), at + 0.3, i);
      }
    }
    if (points.length < (main ? 12 : 5)) continue; // 刚长出来就碰到文字的不画
    const duration = ((points.length - 1) * STEP) / SPEED;
    addLeaf(x, y, angle + jitter(12), begin + duration, points.length - 1);
    branches.push({ d: smooth(points), points, depth, parent, from: step, width: WIDTHS[depth], at: begin, duration });
  }
  // 先长靠近根部的，掺一点随机
  leaves.sort((a, b) => a.order - b.order);
  return { branches, leaves };
}
