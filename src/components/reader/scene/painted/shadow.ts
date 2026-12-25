// 夏夜的小影子（season-scenes.md"插画版"）。06 萤火：在枝上跟着一只萤火虫走，伸手去够，眼睛一直看着它；08 远雷：坐在枝上，只有远处微亮时才看得见。
// 光太近就往右跳下枝头，光走开 3 秒后回来。原画坐标为 shadow-firefly-full.png（482×566）与 shadow-full.png（558×591），都朝左；
// 素材由 references/season-paint/summer/moods.mjs 导出：眼白、瞳孔在下，挖了眼洞的身体盖在上面，所以眼珠怎么转都不出眼眶
import type { Point } from "./kitten-rig";
import { blinker, clamp, settle, smooth, spring, turned, type Seat } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

export const SHY = 120; // 光离这么近就躲
export const RETURN = 3; // 光走开几秒后回来
const PACE = 34; // 走路，稿像素每秒
const STRIDE = 15;
const LEAVE = 0.75; // 跳下枝头用多久

interface Part {
  at: Point; // 绕着哪里转
  on(x: number, y: number): number; // 这一点有多少属于它
}
interface Eye {
  white: number[];
  lid: number[];
  pupil: number[]; // 图集里的位置
  box: number[]; // 原画里的位置
  spot: number[];
  middle: Point;
  rest: Point; // 原画里瞳孔偏离正中多少
  room: Point; // 瞳孔最多能挪多少
}
interface Art {
  sheet: number[];
  shade: number[];
  body: number[];
  size: number[]; // 原画宽高
  scale: number;
  foot: Point; // 踩在枝上的点
  head: Point;
  leaf: Part;
  arm: Part;
  legs: Part[];
  eyes: Eye[];
}
const FIREFLY: Art = {
  sheet: [427, 351],
  shade: [303, 185, 120, 24],
  body: [0, 0, 299, 351],
  size: [482, 566],
  scale: 90 / 482,
  foot: [300, 558],
  head: [230, 210],
  leaf: { at: [300, 84], on: (_, y) => 1 - smooth(70, 104, y) },
  arm: { at: [92, 222], on: (x, y) => (1 - smooth(70, 108, x)) * (1 - smooth(230, 275, y)) },
  legs: [
    { at: [150, 440], on: (x, y) => (1 - smooth(130, 165, x)) * smooth(415, 445, y) },
    { at: [325, 478], on: (x, y) => smooth(240, 268, x) * smooth(486, 512, y) },
  ],
  eyes: [
    { white: [303, 0, 45, 55], lid: [352, 0, 45, 55], pupil: [303, 59, 21, 26], box: [104, 136, 72, 88], spot: [125.8, 152, 34.4, 42], middle: [140, 180], rest: [3, -7], room: [5, 9] },
    { white: [303, 89, 58, 59], lid: [365, 89, 58, 59], pupil: [303, 152, 29, 29], box: [198, 157, 94, 95], spot: [212.8, 171.6, 46.4, 46.8], middle: [245, 204], rest: [-9, -9], room: [10, 11] },
  ],
};
const THUNDER: Art = {
  sheet: [447, 319],
  shade: [305, 194, 120, 24],
  body: [0, 0, 301, 319],
  size: [558, 591],
  scale: 94 / 558,
  foot: [330, 578],
  head: [260, 220],
  leaf: { at: [320, 78], on: (_, y) => 1 - smooth(62, 96, y) },
  arm: { at: [104, 335], on: (x, y) => (1 - smooth(84, 112, x)) * smooth(330, 360, y) * (1 - smooth(425, 445, y)) },
  legs: [
    { at: [140, 505], on: (x, y) => (1 - smooth(70, 150, x)) * smooth(440, 462, y) },
    { at: [262, 560], on: (x, y) => smooth(190, 205, x) * (1 - smooth(236, 262, x)) * smooth(480, 500, y) },
  ],
  eyes: [
    { white: [305, 0, 48, 57], lid: [357, 0, 48, 57], pupil: [305, 61, 21, 25], box: [140, 112, 88, 106], spot: [171.2, 130.6, 39.6, 46.8], middle: [183, 167], rest: [8, -13], room: [7, 13] },
    { white: [305, 90, 67, 67], lid: [376, 90, 67, 67], pupil: [305, 161, 32, 29], box: [252, 126, 124, 124], spot: [276.8, 140.8, 58.4, 54.4], middle: [314, 188], rest: [-8, -20], room: [14, 18] },
  ],
};

export interface ShadowAround {
  lamp: Point | null; // 都是稿坐标
  look: Point | null; // 眼睛看哪；null 为自己张望
  chase?: Point | null; // 跟着谁走（06 的那只萤火虫）
  glow?: number; // 0–1：08 被远处的闪电照亮多少，没照亮就看不见
}
export interface Shadow {
  readonly puppet: Puppet;
  readonly mood: "following" | "sitting" | "hiding";
  readonly x: number; // 站在稿中的哪里
  readonly head: Point;
  step(seconds: number, seat: Seat, around: ShadowAround): void;
  startle(): void;
}

export function createShadow(kind: "firefly" | "thunder", range: [number, number], random: () => number = Math.random): Shadow {
  const art = kind === "firefly" ? FIREFLY : THUNDER;
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet(art.sheet, [
    { from: art.shade, art: [0, 0, 120, 24], cols: 1, rows: 1 },
    ...art.eyes.flatMap(({ white, pupil, box, spot }) => [
      { from: white, art: box, cols: 2, rows: 2 },
      { from: pupil, art: spot, cols: 2, rows: 2 },
    ]),
    { from: art.body, art: [0, 0, ...art.size], cols: 13, rows: 15 },
    ...art.eyes.map(({ lid, box }) => ({ from: lid, art: box, cols: 2, rows: 4 })),
  ]);
  const BODY = 1 + art.eyes.length * 2;
  const face = spring(2, 0.85, 1); // 1 朝左，-1 朝右
  const lean = spring(1.8, 0.5);
  const squat = spring(3.2, 0.42);
  const reach = spring(2.4, 0.4);
  const gazeX = spring(6, 0.85);
  const gazeY = spring(6, 0.85);
  const springs = [face, lean, squat, reach, gazeX, gazeY];
  const blink = blinker(between);
  let clock = random() * 10;
  let x = range[1];
  let speed = 0;
  let stride = 0;
  let hop = 1; // 跳到哪，1 为落地
  let hopAt = clock + between(3, 6);
  let sinceShy = 9;
  let gone = 0; // 0 在枝上，1 已经跳走
  let glance: Point = [-0.6, -0.8];
  let glanceAt = 0;
  const head: Point = [x, 0];
  // 网格上的每一点有多少属于叶子、手和脚，只算一次；瞳孔的点会挪动，不记
  const known = new Map<number, number[]>();
  const sharesOf = (px: number, py: number) => [art.leaf.on(px, py), art.arm.on(px, py), ...art.legs.map((leg) => leg.on(px, py))];
  const shares = (px: number, py: number) => {
    const key = px * 10000 + py;
    let found = known.get(key);
    if (!found) known.set(key, (found = sharesOf(px, py)));
    return found;
  };

  return {
    puppet,
    get mood() {
      return sinceShy < RETURN ? "hiding" : kind === "firefly" ? "following" : "sitting";
    },
    get x() {
      return x;
    },
    head,
    startle() {
      if (sinceShy < RETURN) return;
      squat.speed += 9;
      blink.now();
      hopAt = Math.min(hopAt, clock + 0.35);
    },
    step(seconds, seat, { lamp, look, chase, glow = 1 }) {
      clock += seconds;
      sinceShy += seconds;
      const { scale, foot } = art;
      const flip = face.value < 0 ? Math.min(-0.12, face.value) : Math.max(0.12, face.value);
      head[0] = seat.x + (art.head[0] - foot[0]) * scale * flip;
      head[1] = seat.y + (art.head[1] - foot[1]) * scale;
      const away = lamp ? Math.hypot(lamp[0] - head[0], lamp[1] - head[1]) : Infinity;
      if (away < SHY) sinceShy = 0;
      const shy = sinceShy < RETURN;
      gone = clamp(gone + (shy ? seconds : -seconds) / LEAVE, 0, 1);

      // 跟着萤火虫在枝上走
      let want = 0;
      if (chase && !shy && !gone) {
        const goal = clamp(chase[0] + 58, range[0], range[1]);
        const left = goal - x;
        if (Math.abs(left) > (speed ? 2 : 16)) want = Math.sign(left) * PACE * clamp(Math.abs(left) / 14, 0.3, 1);
      }
      speed += (want - speed) * (1 - Math.exp(-seconds * 6));
      if (Math.abs(speed) < 0.5 && !want) speed = 0;
      x = clamp(x + speed * seconds, range[0], range[1]);
      stride += (Math.abs(speed) * seconds) / STRIDE;
      if (shy) face.goal = -1;
      else if (chase && Math.abs(chase[0] - seat.x) > 18) face.goal = chase[0] < seat.x ? 1 : -1;
      else if (!chase) face.goal = 1;

      // 眼睛：看着目标；没有目标时每隔几秒换个方向
      if (clock > glanceAt) {
        glance = [between(-1, 0.5), between(-1, 0.1)];
        glanceAt = clock + between(1.8, 4.5);
      }
      const dx = look ? (look[0] - head[0]) * Math.sign(flip) : glance[0];
      const dy = look ? look[1] - head[1] : glance[1];
      const far = Math.hypot(dx, dy) || 1;
      const pull = look ? Math.min(1, far / 46) : 1;
      gazeX.goal = (dx / far) * pull;
      gazeY.goal = (dy / far) * pull;

      const near = chase ? Math.hypot(chase[0] - head[0], chase[1] - head[1]) : Infinity;
      reach.goal = near < 105 ? 1 : 0; // 够得着就伸手
      lean.goal = kind === "firefly" ? clamp((near < 130 ? 0.07 : 0) + Math.abs(speed) * 0.0016, 0, 0.12) : 0.02 * Math.sin(clock * 0.5);
      if (kind === "firefly" && clock > hopAt && !shy) {
        if (near < 130) hop = 0; // 跳起来够一下
        hopAt = clock + between(3.5, 8);
      }
      hop = Math.min(1, hop + seconds / 0.42);
      if (hop < 1 && hop + seconds / 0.42 >= 1) squat.speed += 5;
      settle(springs, seconds);
      const lids = blink.step(seconds);

      const walk = smooth(3, 18, Math.abs(speed));
      const swing = Math.sin(stride * Math.PI);
      const bounce = Math.abs(Math.cos(stride * Math.PI)) * 12 * walk;
      const jump = hop < 1 ? Math.sin(hop * Math.PI) : 0;
      const breath = Math.sin(clock * 2);
      const tall = 1 + 0.014 * breath - 0.1 * squat.value + 0.05 * jump;
      const wide = 1 - 0.008 * breath + 0.06 * squat.value - 0.03 * jump;
      const wave = reach.value * (0.5 + 0.5 * Math.sin(clock * 5.2)) * 0.34 + 0.05 * Math.sin(clock * 1.4);
      const tip = -lean.speed * 0.05 + 0.035 * Math.sin(clock * 1.5) + 0.06 * jump - squat.speed * 0.006;
      const dangle = 0.09 * Math.sin(clock * 1.7);
      // 躲开：蹲一下，朝右跳下枝头
      const off = smooth(0.12, 1, gone);
      const fled: Point = [off * 92, -46 * Math.sin(Math.min(1, off * 1.25) * Math.PI) + off * off * 34];
      const c = Math.cos(seat.angle);
      const s = Math.sin(seat.angle);
      const place = (px: number, py: number): Point => {
        const lx = (px - foot[0]) * scale * flip;
        const ly = (py - foot[1]) * scale;
        return [seat.x + lx * c - ly * s + fled[0], seat.y + lx * s + ly * c + fled[1]];
      };
      const bend = (px: number, py: number, [onLeaf, onArm, left, right]: number[]): Point => {
        if (onLeaf) [px, py] = turned(px, py, art.leaf.at, tip * onLeaf);
        if (onArm) [px, py] = turned(px, py, art.arm.at, (kind === "firefly" ? wave - 0.1 : 0.04 * breath) * onArm);
        if (left) [px, py] = turned(px, py, art.legs[0].at, (kind === "firefly" ? swing * 0.42 * walk + jump * 0.3 : dangle) * left);
        if (right) [px, py] = turned(px, py, art.legs[1].at, (kind === "firefly" ? -swing * 0.42 * walk - jump * 0.25 : dangle * 0.5) * right);
        const planted = Math.max(left, right); // 脚不跟着身子起伏
        const body = 1 - planted;
        px = foot[0] + (px - foot[0]) * (1 + (wide - 1) * body);
        py = foot[1] - (foot[1] - py) * (1 + (tall - 1) * body);
        if (body) [px, py] = turned(px, py, foot, (-lean.value + swing * 0.05 * walk - seat.speed * 0.02) * body);
        return place(px, py - bounce * body - jump * 62);
      };
      const shape = (px: number, py: number) => bend(px, py, shares(px, py));

      const alpha = glow * (1 - smooth(0.7, 1, gone));
      const seen = alpha > 0.004;
      puppet.pose(0, seen ? (px, py) => [seat.x + ((px - 60) * 0.62 * c - (py - 12) * 0.5 * s), seat.y + ((px - 60) * 0.62 * s + (py - 12) * 0.5 * c) + 3] : null, 1, alpha * (1 - off) * (1 - 0.5 * jump));
      art.eyes.forEach(({ rest, room, box }, i) => {
        const mx = gazeX.value * room[0] - rest[0];
        const my = gazeY.value * room[1] - rest[1];
        puppet.pose(1 + i * 2, seen ? shape : null, 1, alpha);
        puppet.pose(2 + i * 2, seen ? (px, py) => bend(px + mx, py + my, sharesOf(px + mx, py + my)) : null, 1, alpha);
        puppet.pose(BODY + 1 + i, seen && lids > 0.02 ? (px, py) => bend(px, box[1] + (py - box[1]) * lids, shares(px, py)) : null, 1, alpha);
      });
      puppet.pose(BODY, seen ? shape : null, 1, alpha);
    },
  };
}
