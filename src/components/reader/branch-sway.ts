// 滚动时树枝的摇摆（reader-post-detail.md"两侧树枝"）：纯函数。每根枝条是根部固定的弹性杆，越靠近梢头弯得越多
import type { Blocked, Branch, Plant } from "./branches";

export interface Pose {
  points: [number, number][];
  turns: number[]; // 每个折点处转过的角度（度）
}
export interface Spring {
  angle: number;
  velocity: number;
  stiffness: number; // 固有角频率，越大荡得越快
}
// 向上、向下弯到头时梢头转过的角度（带符号）
export interface SwayLimit {
  up: number;
  down: number;
}

const MAX_BEND = [11, 16, 22]; // 主枝、一级、二级分枝
const UPRIGHT = 0.3; // 竖直的枝条不受力，也给一点
const DAMPING = 0.2;
const SUBSTEP = 1 / 120;
const RAD = Math.PI / 180;

// angles：每根枝条梢头相对自身转过的角度；分枝随主枝一起转。branches 中主枝总在分枝之前
export function bend(branches: Branch[], angles: number[]): Pose[] {
  const poses: Pose[] = [];
  branches.forEach(({ points, parent, from }, index) => {
    const base = parent < 0 ? null : poses[parent];
    let [x, y] = base ? base.points[from] : points[0];
    const turn = base ? base.turns[from] : 0;
    const pose: Pose = { points: [[x, y]], turns: [turn] };
    for (let i = 1; i < points.length; i++) {
      const angle = turn + (angles[index] * i) / (points.length - 1);
      const cos = Math.cos(angle * RAD);
      const sin = Math.sin(angle * RAD);
      const dx = points[i][0] - points[i - 1][0];
      const dy = points[i][1] - points[i - 1][1];
      x += dx * cos - dy * sin;
      y += dx * sin + dy * cos;
      pose.points.push([x, y]);
      pose.turns.push(angle);
    }
    poses.push(pose);
  });
  return poses;
}

export const createSpring = (stiffness: number): Spring => ({ angle: 0, velocity: 0, stiffness });

export function stepSpring(spring: Spring, target: number, seconds: number): number {
  const { stiffness } = spring;
  for (let left = seconds; left > 1e-6; left -= SUBSTEP) {
    const dt = Math.min(SUBSTEP, left);
    spring.velocity += (stiffness * stiffness * (target - spring.angle) - 2 * DAMPING * stiffness * spring.velocity) * dt;
    spring.angle += spring.velocity * dt;
  }
  return spring.angle;
}

// 同一棵树一起收小幅度，直到弯到头时枝叶都不碰侧栏文字、不进纸张
export function swayLimits({ branches, leaves }: Plant, text: Blocked | null, width: number): SwayLimit[] {
  const roots: number[] = [];
  const full = branches.map(({ points, parent, depth }, index) => {
    roots.push(parent < 0 ? index : roots[parent]);
    const [x0, y0] = points[0];
    const [x1, y1] = points[points.length - 1];
    const lever = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0);
    return MAX_BEND[depth] * Math.max(UPRIGHT, Math.abs(lever)) * (lever < 0 ? -1 : 1);
  });
  const clear = (x: number, y: number, room: number) =>
    x + room < width && !(text && x + room > text.x0 && x - room < text.x1 && y - room < text.bottom);
  const scaled = (sign: number) => {
    const scale = branches.map(() => 0);
    for (const root of new Set(roots)) {
      for (let k = 10; k > 0; k--) {
        const poses = bend(branches, full.map((angle, i) => (roots[i] === root ? (sign * angle * k) / 10 : 0)));
        const fits =
          poses.every(({ points }, i) => roots[i] !== root || points.every(([x, y]) => clear(x, y, 1))) &&
          leaves.every(({ branch, step, size }) => roots[branch] !== root || clear(...poses[branch].points[step], size * 0.7));
        if (!fits) continue;
        scale[root] = k / 10;
        break;
      }
    }
    return full.map((angle, i) => sign * angle * scale[roots[i]]);
  };
  const up = scaled(-1);
  const down = scaled(1);
  return up.map((angle, i) => ({ up: angle, down: down[i] }));
}
