// 枝叶的物理（season-scenes.md"插画版"）：枝干 → 小枝 → 叶子逐级带动，落下的就是枝上那片叶子；樱花的花梗当作小枝，花长在梗端，落下的是花上那一瓣。
// 不碰页面与 WebGL；坐标都是设计稿像素（1440×819），角度为弧度，y 向下。素材与骨架由 references/season-paint/{summer,spring}/atlas.mjs 导出
import type { Point } from "./kitten-rig";
import type { Sheet } from "./puppet";

// 一张小图怎么摆：图集里的 x, y, 宽, 高 | 中心在稿中的 x, y | 旋转 | 每个图集像素合多少稿像素
type Placement = number[];
export interface FoliageData {
  size: number[];
  limbs: number[][][];
  limbWood: number[][]; // 每根枝干的贴图：图集 x, y | 对应的稿 x, y | 每个稿像素合多少图集像素
  twigs: { p: number[][]; on: number[]; front: number; half: number; wood?: number[]; skin?: number[] }[]; // skin 是一段直的小图，沿小枝铺开
  tops: {
    at: Placement;
    root: number[];
    dir: number;
    twig: number;
    u?: number; // 长在小枝的哪里，默认梢头
    front: number;
    bare?: Placement; // 掉了一瓣的样子
    petal?: Placement; // 掉的那一瓣
    keeps?: boolean; // 不会掉
    ahead?: boolean; // 在灯的前面，灯照过来时是暗影
    stiff?: boolean; // 贴在枝上，自己不摆不翻（积雪）
  }[];
}
// 各季的脾气
export interface Habit {
  turn: number; // 翻面时变窄多少
  gravity: number;
  drift: number; // 被风带走多少
  flutter: number; // 飘落时翻得多快
  inward: number; // 朝画面中间飘的风，像素每秒
  regrow: number[]; // 掉了以后隔几秒再长
  clump?: boolean; // 整块往下掉，不飘不翻（积雪）
  wind?: number; // 风有多大，默认 1
  patter?: number; // 雨点每秒敲在小枝上多少下
}
export const LEAFY: Habit = { turn: 1, gravity: 610, drift: 1.3, flutter: 1, inward: 0, regrow: [6, 11] };

const STEP = 1 / 90;
const MAX_SECONDS = 0.25;
const REACH = 95; // 点在枝叶多近以内算点中
const LIMB_HALF = 15;
const MAX_FALLING = 24;
const FADE = 80; // 落到底部前这么高开始淡出
const SHADOW = 0.38; // 灯前面的花最多暗多少
const SHORE = 190; // weight 差 0.3，落点前后差约 57

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

interface Spring {
  value: number;
  speed: number;
  stiffness: number;
  damping: number;
}
const spring = (hertz: number, ratio: number): Spring => ({ value: 0, speed: 0, stiffness: (hertz * 2 * Math.PI) ** 2, damping: 2 * ratio * hertz * 2 * Math.PI });
const pull = (s: Spring, force: number, seconds: number) => {
  s.speed += (force - s.stiffness * s.value - s.damping * s.speed) * seconds;
  s.value += s.speed * seconds;
};

// 一段会弯的木头：静止的折线，和按各节转角重新接起来的折线
interface Wood {
  rest: Point[];
  now: Point[];
  before: Point[];
  turn: number[]; // 每节相对静止时转过的角度
  half: number;
}
const wood = (points: number[][], half: number): Wood => ({
  rest: points as Point[],
  now: points.map(([x, y]) => [x, y]),
  before: points.map(([x, y]) => [x, y]),
  turn: points.map(() => 0),
  half,
});
const bend = (w: Wood, root: Point, angle: (u: number) => number) => {
  const last = w.rest.length - 1;
  w.now[0][0] = root[0];
  w.now[0][1] = root[1];
  w.turn[0] = angle(0);
  for (let i = 1; i <= last; i++) {
    const a = (w.turn[i] = angle(i / last));
    const c = Math.cos(a);
    const s = Math.sin(a);
    const dx = w.rest[i][0] - w.rest[i - 1][0];
    const dy = w.rest[i][1] - w.rest[i - 1][1];
    w.now[i][0] = w.now[i - 1][0] + dx * c - dy * s;
    w.now[i][1] = w.now[i - 1][1] + dx * s + dy * c;
  }
};
// 折线上 u 处的位置；rest 为 true 取静止时的
const along = (points: Point[], u: number): Point => {
  const at = clamp(u, 0, 1) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(at));
  const t = at - i;
  return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
};
const turnAt = (w: Wood, u: number) => {
  const at = clamp(u, 0, 1) * (w.turn.length - 1);
  const i = Math.min(w.turn.length - 2, Math.floor(at));
  return w.turn[i] + (w.turn[i + 1] - w.turn[i]) * (at - i);
};
// 原来在 point 的东西跟着 u 处一起动之后的位置
const carried = (w: Wood, u: number, [x, y]: Point): Point => {
  const [rx, ry] = along(w.rest, u);
  const [nx, ny] = along(w.now, u);
  const a = turnAt(w, u);
  return [nx + (x - rx) * Math.cos(a) - (y - ry) * Math.sin(a), ny + (x - rx) * Math.sin(a) + (y - ry) * Math.cos(a)];
};
const closest = (points: Point[], x: number, y: number) => {
  let best = { away: Infinity, u: 0 };
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const ex = points[i + 1][0] - ax;
    const ey = points[i + 1][1] - ay;
    const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
    const away = Math.hypot(x - ax - ex * t, y - ay - ey * t);
    if (away < best.away) best = { away, u: (i + t) / (points.length - 1) };
  }
  return best;
};

interface Limb extends Wood {
  sag: Spring; // 整根上下
  whip: Spring; // 梢头的二次弯曲
  down: 1 | -1; // 往下压是顺时针还是逆时针
}
interface Twig extends Wood {
  parent: Wood;
  u: number;
  sway: Spring;
  arm: Point; // 根到梢的方向
  push: number; // 这一刻外力的角加速度
}
interface Leaf {
  whole: Placement;
  bare: Placement | null;
  loose: Placement | null; // 掉下来的那片；null 为不会掉
  root: Point;
  arm: Point;
  size: number;
  ahead: boolean;
  stiff: boolean;
  twig: Twig;
  u: number;
  swing: Spring; // 绕叶柄摆
  roll: Spring; // 翻面
  at: Point;
  phase: number;
  grown: number; // 1 长好，0 掉了
  regrowAt: number;
}
// 一片离枝的叶子：一块薄片，横着受的风阻大、顺着小，于是会滑、会停、会翻回来
interface Falling {
  loose: Placement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tilt: number;
  spin: number;
  flat: number; // 从正对着人到放平
  lean: number;
  yaw: number;
  yawSpeed: number;
  weight: number;
  lift: number; // 越大越容易翻跟头
  inward: number;
  age: number;
}

// 顶点为 x, y, 明暗, 不透明度
export interface Foliage extends Sheet {
  readonly falling: number;
  hush: ((x: number, y: number) => number) | null; // 飘到文字附近时淡到多少
  land: ((x: number, y: number) => void) | null; // 有水面时：花瓣落到水上那一刻，之后由水面接手
  loose: ((x: number, y: number) => void) | null; // 有东西离开枝头那一刻
  glow: { x: number; y: number; radius: number; strength: number } | null; // 灯，稿坐标；只影响 ahead 的花叶
  step(seconds: number, floor: number): void;
  distance(x: number, y: number): number; // 离最近的枝条多远
  poke(x: number, y: number, strength?: number): boolean; // 点一下；返回是否点中枝叶
  shed(x: number, y: number, count: number): void;
  brush(x: number, y: number, vx: number, vy: number): void; // 鼠标划过
  carry(limb: number, point: Point): { x: number; y: number; angle: number; speed: number };
  ride(on: number, point: Point): Point | null; // 原来在 point 的东西此刻在哪：on 为负是枝干（-1 是第一根），否则是第几朵花叶；它正缺着时为 null
}

export function createFoliage(data: FoliageData, random: () => number = Math.random, habit: Habit = LEAFY): Foliage {
  const between = (low: number, high: number) => low + (high - low) * random();
  const limbs: Limb[] = data.limbs.map((points) => ({
    ...wood(points, LIMB_HALF),
    sag: spring(between(0.95, 1.1), 0.1),
    whip: spring(between(2.3, 2.7), 0.11),
    down: points[points.length - 1][0] > points[0][0] ? 1 : -1,
  }));
  const twigs = data.twigs.map(({ p, half }) => {
    const [x0, y0] = p[0];
    const [x1, y1] = p[p.length - 1];
    const length = Math.hypot(x1 - x0, y1 - y0);
    return { ...wood(p, half), u: 0, sway: spring(between(1.5, 1.8) * Math.sqrt(120 / length), between(0.09, 0.13)), arm: [(x1 - x0) / length, (y1 - y0) / length], push: 0 } as unknown as Twig;
  });
  twigs.forEach((twig, i) => {
    const [on, u] = data.twigs[i].on;
    twig.parent = on < 0 ? limbs[-1 - on] : twigs[on];
    twig.u = u;
  });
  const order = [...twigs].sort((a, b) => Number(twigs.includes(a.parent as Twig)) - Number(twigs.includes(b.parent as Twig))); // 长在小枝上的后算
  const leaves: Leaf[] = data.tops.map(({ at, root: [px, py], dir, twig, u = 1, bare, petal, keeps, ahead = false, stiff = false }) => {
    const size = Math.hypot(at[2], at[3]) * at[7];
    return {
      whole: at,
      bare: bare ?? null,
      loose: keeps ? null : (petal ?? at),
      root: [px, py],
      arm: [Math.cos(dir), Math.sin(dir)],
      size,
      ahead,
      stiff,
      twig: twigs[twig],
      u,
      swing: spring(between(2.4, 3.3) * Math.sqrt(55 / size), between(0.12, 0.18)),
      roll: spring(between(1.8, 2.8), 0.16),
      at: [px, py],
      phase: random() * 6.28,
      grown: 1,
      regrowAt: 0,
    };
  });

  // 绘制顺序与原画相同：后排小枝、后排叶、前排小枝、枝干、前排叶；最后是正在落的
  const strips: { wood: Wood; first: number; from?: number[]; skin?: number[] }[] = [];
  const slots: { leaf: Leaf; first: number }[] = []; // 会掉瓣的花占两个：少一瓣的在下，完整的在上
  let quads = 0;
  const lay = (w: Wood, from?: number[], skin?: number[]) => {
    strips.push({ wood: w, first: quads, from, skin });
    quads += w.rest.length - 1;
  };
  for (const front of [0, 1]) {
    twigs.forEach((twig, i) => data.twigs[i].front === front && lay(twig, data.twigs[i].wood, data.twigs[i].skin));
    if (front) limbs.forEach((limb, i) => lay(limb, data.limbWood[i]));
    leaves.forEach((leaf, i) => {
      if (data.tops[i].front !== front) return;
      slots.push({ leaf, first: quads });
      quads += leaf.bare ? 2 : 1;
    });
  }
  const attached = quads;
  quads += MAX_FALLING;
  const uv = new Float32Array(quads * 8);
  const vertices = new Float32Array(quads * 16);

  const [width, height] = data.size;
  // 折线两侧各让出 half 的带子；相邻两节共用端点，弯起来不裂开
  const ribbon = (w: Wood, points: Point[], put: (quad: number, corner: number, x: number, y: number) => void) => {
    const last = points.length - 1;
    const normals = points.map((_, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(last, i + 1)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(-(b[1] - a[1]) / length) * w.half, ((b[0] - a[0]) / length) * w.half];
    });
    for (let i = 0; i < last; i++)
      for (let corner = 0; corner < 4; corner++) {
        const end = i + (corner >> 1);
        const side = corner & 1 ? 1 : -1;
        put(i, corner, points[end][0] + normals[end][0] * side, points[end][1] + normals[end][1] * side);
      }
  };
  for (const { wood: w, first, from, skin } of strips) {
    const sections = w.rest.length - 1;
    ribbon(w, w.rest, (quad, corner, x, y) => {
      const at = (first + quad) * 8 + corner * 2;
      if (skin) {
        uv[at] = (skin[0] + (corner & 1 ? 0 : skin[2])) / width;
        uv[at + 1] = (skin[1] + ((quad + (corner >> 1)) / sections) * skin[3]) / height;
      } else if (from) {
        uv[at] = (from[0] + (x - from[2]) * from[4]) / width;
        uv[at + 1] = (from[1] + (y - from[3]) * from[4]) / height;
      }
    });
  }
  const mapLeaf = (quad: number, [ax, ay, w, h]: number[]) => {
    for (let corner = 0; corner < 4; corner++) {
      uv[quad * 8 + corner * 2] = (ax + (corner >> 1 ? w : 0)) / width;
      uv[quad * 8 + corner * 2 + 1] = (ay + (corner & 1 ? h : 0)) / height;
    }
  };
  for (const { leaf, first } of slots) {
    if (leaf.bare) mapLeaf(first, leaf.bare);
    mapLeaf(first + (leaf.bare ? 1 : 0), leaf.whole);
  }

  let clock = random() * 100;
  let bottom = 819;
  let land: Foliage["land"] = null;
  let loosened: Foliage["loose"] = null;
  let falling: Falling[] = [];
  let due: { at: number; leaf: Leaf }[] = [];

  // 风：一阵一阵从左往右穿过枝叶，同一时刻各处不同。单位为空气速度（像素每秒）
  const wind = (x: number, y: number) => {
    const swell = 0.55 + 0.45 * Math.sin(clock * 0.37 - x * 0.0016) * Math.sin(clock * 0.23 + 1.3);
    return (habit.wind ?? 1) * swell * (13 + 15 * Math.sin(clock * 1.25 - x * 0.011 + y * 0.003) + 9 * Math.sin(clock * 2.7 - x * 0.021 + y * 0.013));
  };

  const pose = () => {
    for (const limb of limbs) {
      const { sag, whip, down } = limb;
      const a = down * sag.value;
      const b = down * whip.value;
      bend(limb, limb.rest[0], (u) => a * u ** 1.1 + b * Math.sin(u * 4.2) * u);
    }
    for (const twig of order) {
      const base = turnAt(twig.parent, twig.u);
      const sway = twig.sway.value;
      bend(twig, carried(twig.parent, twig.u, twig.rest[0]), (t) => base + sway * (0.3 + 0.95 * t));
    }
  };

  const drop = (leaf: Leaf) => {
    if (leaf.grown < 1 || !leaf.loose || falling.length >= MAX_FALLING) return;
    const { loose } = leaf;
    const angle = turnAt(leaf.twig, leaf.u) + leaf.swing.value;
    const cx = loose[4] - leaf.root[0];
    const cy = loose[5] - leaf.root[1];
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    leaf.grown = 0;
    leaf.regrowAt = clock + between(habit.regrow[0], habit.regrow[1]);
    falling.push({
      loose,
      x: leaf.at[0] + cx * c - cy * s,
      y: leaf.at[1] + cx * s + cy * c,
      vx: between(-70, 70),
      vy: 0,
      tilt: angle + loose[6],
      spin: between(-1.2, 1.2),
      flat: 0,
      lean: between(0.95, 1.25) * (random() < 0.5 ? -1 : 1),
      yaw: 0,
      yawSpeed: between(-0.9, 0.9),
      weight: between(0.85, 1.15),
      lift: (random() < 0.25 ? 0.0004 : between(0.00018, 0.00026)) * habit.flutter,
      inward: habit.inward && habit.inward * limbs[0].down * between(0.1, 1.7),
      age: 0,
    });
    const { x, y } = falling[falling.length - 1];
    loosened?.(x, y);
  };

  const fly = (f: Falling, seconds: number) => {
    f.age += seconds;
    if (habit.clump) {
      f.vx += (wind(f.x, f.y) * habit.drift - f.vx) * 2.4 * seconds;
      f.vy += (habit.gravity * f.weight - f.vy * 1.5) * seconds;
      f.tilt += f.spin * seconds;
      f.x += f.vx * seconds;
      f.y += f.vy * seconds;
      return;
    }
    // 离枝时还正对着人，风一托就放平；放平以后侧滑、摆荡才显出来
    f.flat += (1 - f.flat) * (1 - Math.exp(-seconds * 2.4));
    f.yaw += f.yawSpeed * seconds * f.flat;
    const c = Math.cos(f.tilt);
    const s = Math.sin(f.tilt);
    const vx = f.vx - wind(f.x, f.y) * habit.drift - f.inward;
    const slide = vx * c + f.vy * s; // 顺着叶面
    const plunge = -vx * s + f.vy * c; // 正对叶面
    const face = 1.6 + Math.abs(plunge) * 0.03;
    const edge = 0.6;
    const gravity = habit.gravity * f.weight * smooth(0, 0.35, f.age);
    f.vx += (-slide * edge * c + plunge * face * s) * seconds;
    f.vy += (gravity - slide * edge * s - plunge * face * c) * seconds;
    // 迎风的一侧被托起来：滑得越快抬头越多，抬到头就停住、往回滑
    f.spin += (-slide * plunge * f.lift - f.spin * 1.4) * seconds;
    f.tilt += f.spin * seconds;
    f.x += f.vx * seconds;
    f.y += f.vy * seconds;
  };

  const advance = (seconds: number, floor: number) => {
    clock += seconds;
    for (const limb of limbs) {
      const [x, y] = limb.now[limb.now.length - 1];
      const gust = wind(x, y);
      pull(limb.sag, gust * 0.006, seconds);
      pull(limb.whip, gust * 0.02, seconds);
    }
    if (habit.patter && random() < habit.patter * seconds) {
      const { sway, rest } = twigs[Math.floor(random() * twigs.length)];
      sway.speed += between(-0.5, 0.5) * Math.min(1, 120 / Math.hypot(rest[rest.length - 1][0] - rest[0][0], rest[rest.length - 1][1] - rest[0][1]));
    }
    pose();
    for (const twig of twigs) {
      const tip = twig.now.length - 1;
      const [x, y] = twig.now[tip];
      // 空气相对小枝的速度：风，减去它自己在动
      const vx = wind(x, y) - (x - twig.before[tip][0]) / seconds;
      const vy = -(y - twig.before[tip][1]) / seconds;
      const base = twig.now[0];
      const jerkX = (base[0] - twig.before[0][0]) / seconds;
      const jerkY = (base[1] - twig.before[0][1]) / seconds;
      const [ax, ay] = twig.arm;
      pull(twig.sway, (ax * vy - ay * vx) * 0.075 - (ax * jerkY - ay * jerkX) * 0.12, seconds);
      for (let i = 0; i <= tip; i++) {
        twig.before[i][0] = twig.now[i][0];
        twig.before[i][1] = twig.now[i][1];
      }
    }
    for (const leaf of leaves) {
      const [x, y] = carried(leaf.twig, leaf.u, leaf.root);
      const vx = wind(x + leaf.phase * 9, y) - (x - leaf.at[0]) / seconds;
      const vy = -(y - leaf.at[1]) / seconds;
      leaf.at[0] = x;
      leaf.at[1] = y;
      if (!leaf.grown && clock > leaf.regrowAt) leaf.grown = 0.001;
      if (leaf.grown && leaf.grown < 1) leaf.grown = Math.min(1, leaf.grown + seconds / 1.6);
      if (leaf.stiff) continue;
      const [ax, ay] = leaf.arm;
      const across = ax * vy - ay * vx;
      pull(leaf.swing, across * 0.62, seconds);
      pull(leaf.roll, (vx * ax + vy * ay) * 0.7 + across * 0.9 * Math.sin(leaf.phase), seconds);
    }
    if (due.length) {
      for (const { leaf, at } of due) if (at <= clock) drop(leaf);
      due = due.filter(({ at }) => at > clock);
    }
    for (const f of falling) fly(f, seconds);
    falling = falling.filter(({ x, y, weight }) => {
      if (!land) return y < floor + 10;
      if (y < floor - 8 - (weight - 0.85) * SHORE) return true; // 水面有远近，各落各的
      land(x, y);
      return false;
    });
    bottom = floor;
  };

  // 点到的地方往下压：近处的小枝甩得多，所在的枝干整根一沉
  const strike = (x: number, y: number, strength: number) => {
    for (const twig of twigs) {
      const { away, u } = closest(twig.now, x, y);
      const near = Math.exp(-((away / 70) ** 2));
      if (near < 0.02) continue;
      const [ax, ay] = twig.arm;
      const [tx] = along(twig.now, u);
      const dx = clamp((tx - x) / 60, -0.7, 0.7);
      twig.sway.speed += (ax * 1 - ay * dx) * near * (0.4 + u) * 5.2 * strength;
    }
    let best: { limb: Limb; away: number; u: number } | null = null;
    for (const limb of limbs) {
      const on = closest(limb.now, x, y);
      if (!best || on.away < best.away) best = { limb, ...on };
    }
    // 点在小枝或叶子上时，力从它长出来的地方传到枝干
    best!.limb.sag.speed += 0.8 * strength * (0.25 + best!.u);
    best!.limb.whip.speed += 1.6 * strength * (0.3 + 0.7 * best!.u);
  };
  const reach = (x: number, y: number) => Math.min(...[...twigs, ...limbs].map((w) => closest(w.now, x, y).away));

  pose();
  return {
    quads,
    uv,
    vertices,
    hush: null,
    land: null,
    loose: null,
    glow: null,
    get falling() {
      return falling.length + due.length;
    },
    step(elapsed, floor) {
      land = this.land;
      loosened = this.loose;
      const seconds = clamp(elapsed, 0, MAX_SECONDS);
      const steps = Math.ceil(seconds / STEP);
      for (let i = 0; i < steps; i++) advance(seconds / steps, floor);
    },
    distance: reach,
    poke(x, y, strength = 1) {
      const hit = reach(x, y) < REACH;
      strike(x, y, strength * (hit ? 1 : 0.4));
      return hit;
    },
    shed(x, y, count) {
      const nearby = leaves
        .filter(({ grown, loose }) => grown === 1 && loose)
        .map((leaf) => ({ leaf, away: Math.hypot(leaf.at[0] + leaf.arm[0] * leaf.size * 0.5 - x, leaf.at[1] + leaf.arm[1] * leaf.size * 0.5 - y) * between(0.6, 1.5) }))
        .sort((a, b) => a.away - b.away)
        .slice(0, count * 3)
        .filter((_, i) => i % 3 === 0); // 隔着挑，不从同一簇里一起掉
      nearby.forEach(({ leaf }, i) => due.push({ leaf, at: clock + (i ? between(0.15, 1.5) : 0.05) }));
    },
    brush(x, y, vx, vy) {
      const speed = Math.hypot(vx, vy);
      const scale = Math.min(1, 900 / (speed || 1));
      for (const twig of twigs) {
        const { away, u } = closest(twig.now, x, y);
        if (away > 46) continue;
        const [ax, ay] = twig.arm;
        twig.sway.speed += (ax * vy - ay * vx) * scale * (1 - away / 46) * u * 0.0011;
      }
      for (const leaf of leaves) {
        if (leaf.stiff) continue;
        const away = Math.hypot(leaf.at[0] + leaf.arm[0] * leaf.size * 0.5 - x, leaf.at[1] + leaf.arm[1] * leaf.size * 0.5 - y);
        if (away > 40) continue;
        leaf.swing.speed += (leaf.arm[0] * vy - leaf.arm[1] * vx) * scale * (1 - away / 40) * 0.006;
        leaf.roll.speed += speed * scale * (1 - away / 40) * 0.006;
      }
    },
    carry(index, point) {
      const limb = limbs[index];
      const { u } = closest(limb.rest, point[0], point[1]);
      const [x, y] = carried(limb, u, point);
      return { x, y, angle: turnAt(limb, u), speed: limb.sag.speed };
    },
    ride(on, point) {
      if (on < 0) {
        const limb = limbs[-1 - on];
        return carried(limb, closest(limb.rest, point[0], point[1]).u, point);
      }
      const { root, at, twig, u, swing, grown } = leaves[on];
      if (grown < 1) return null;
      const angle = turnAt(twig, u) + clamp(swing.value, -1.1, 1.1);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const [dx, dy] = [point[0] - root[0], point[1] - root[1]];
      return [at[0] + dx * c - dy * s, at[1] + dx * s + dy * c];
    },
    write() {
      const { hush, glow } = this;
      const put = (quad: number, corner: number, x: number, y: number, light: number, alpha: number) => {
        const at = quad * 16 + corner * 4;
        vertices[at] = x;
        vertices[at + 1] = y;
        vertices[at + 2] = light;
        vertices[at + 3] = alpha;
      };
      for (const { wood: w, first } of strips) ribbon(w, w.now, (quad, corner, x, y) => put(first + quad, corner, x, y, 1, 1));
      for (const { leaf, first } of slots) {
        const angle = turnAt(leaf.twig, leaf.u) + clamp(leaf.swing.value, -1.1, 1.1);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const [ax, ay] = leaf.arm;
        const grow = leaf.grown ? smooth(0, 1, leaf.grown) : 0;
        const roll = clamp(leaf.roll.value, -0.9, 0.9);
        const thin = 1 - (0.32 * Math.abs(roll) + 0.1 * roll) * habit.turn; // 翻动时变窄
        const lit = glow && leaf.ahead ? 1 - SHADOW * glow.strength * (1 - smooth(glow.radius * 0.3, glow.radius, Math.hypot(leaf.at[0] - glow.x, leaf.at[1] - glow.y))) : 1;
        const lay = (quad: number, [, , w, h, cx, cy, rot, scale]: Placement, size: number, alpha: number) => {
          const [rc, rs] = rot ? [Math.cos(rot), Math.sin(rot)] : [1, 0];
          for (let corner = 0; corner < 4; corner++) {
            const ox = (corner >> 1 ? w : -w) * scale * 0.5;
            const oy = (corner & 1 ? h : -h) * scale * 0.5;
            const dx = cx + ox * rc - oy * rs - leaf.root[0];
            const dy = cy + ox * rs + oy * rc - leaf.root[1];
            const lengthwise = (dx * ax + dy * ay) * size;
            const across = (dy * ax - dx * ay) * size * thin;
            const qx = lengthwise * ax - across * ay;
            const qy = lengthwise * ay + across * ax;
            put(quad, corner, leaf.at[0] + qx * c - qy * s, leaf.at[1] + qx * s + qy * c, (1 + roll * 0.16 * habit.turn) * lit, alpha);
          }
        };
        if (leaf.bare) {
          // 掉了一瓣的花还在，那一瓣慢慢补上
          lay(first, leaf.bare, 1, leaf.grown < 1 ? 1 : 0);
          lay(first + 1, leaf.whole, 1, grow);
        } else lay(first, leaf.whole, grow, grow ? 1 : 0);
      }
      for (let i = 0; i < MAX_FALLING; i++) {
        const f = falling[i];
        const quad = attached + i;
        if (!f) {
          for (let corner = 0; corner < 4; corner++) put(quad, corner, 0, 0, 1, 0);
          continue;
        }
        mapLeaf(quad, f.loose);
        const halfW = (f.loose[2] * f.loose[7]) / 2;
        const halfH = (f.loose[3] * f.loose[7]) / 2;
        const lean = f.lean * f.flat;
        const [cy, sy] = [Math.cos(f.yaw), Math.sin(f.yaw)];
        const [ct, st] = [Math.cos(f.tilt), Math.sin(f.tilt)];
        // 叶面朝向与右上方来光的夹角
        const light = 1 + 0.2 * (0.6 * st * Math.sin(lean) + 0.66 * ct * Math.sin(Math.abs(lean)) + 0.45 * (Math.cos(lean) - 1));
        const alpha = (land ? 1 : 1 - smooth(bottom - FADE, bottom, f.y)) * (hush?.(f.x, f.y) ?? 1);
        for (let corner = 0; corner < 4; corner++) {
          const dx = corner >> 1 ? halfW : -halfW;
          const dy = corner & 1 ? halfH : -halfH;
          const px = dx * cy - dy * sy;
          const py = (dx * sy + dy * cy) * Math.cos(lean);
          put(quad, corner, f.x + px * ct - py * st, f.y + px * st + py * ct, light, alpha);
        }
      }
    },
  };
}
