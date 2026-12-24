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
export interface Plant {
  branches: Branch[];
  leaves: Leaf[];
}

export const TONES = 3;
const STEP = 6; // 每步长度
const SPEED = 150; // 每秒长度
const WIDTHS = [2, 1.4, 1]; // 主枝、一级、二级分枝
const RAD = Math.PI / 180;
const FIRST_LEAVES = 0.3;
const DROP_WITHIN = 110;
const DROP_MIN = 6;
const DROP_MAX = 14;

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
