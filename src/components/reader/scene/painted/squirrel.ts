// 09、11 的松鼠（season-scenes.md"插画版"）：坐着抱一颗橡果，啃几口停一会儿，抖耳朵、摆尾巴、眨眼。
// 09 坐在枫枝上，点一下就跳着跑出画面，6–10 秒后回来；11 躲在荷叶下，点一下只在原地一惊。
// 原画坐标为图集里的身体（252×252，每个稿像素两格，脸朝左），素材由 references/season-paint/autumn/web.mjs 导出
import type { Point } from "./kitten-rig";
import { blinker, clamp, settle, smooth, spring, still, turned, type Seat } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

const SIZE = 0.5;
export const FEET: Point = [92, 238]; // 坐着的地方
const HEAD: Point = [86, 122]; // 头绕着哪里点
const LEFT_EAR: Point = [50, 68];
const RIGHT_EAR: Point = [74, 86];
const TAIL: Point = [156, 214];
const MOUTH: Point = [34, 118];
const NEAR = 190;
const HOPS = 2;
const HOP = 84;
const AIR = 0.42;
const REST = 0.08;

export interface Squirrel {
  readonly puppet: Puppet;
  readonly mood: "sitting" | "startled" | "leaving" | "away" | "returning";
  readonly calm: boolean;
  readonly x: number; // 离原来的位置多远
  readonly nose: Point;
  step(seconds: number, seat: Seat, pointer: Point | null): "left" | "landed" | null; // 返回这一刻蹬枝起跳，或落回枝上
  startle(): void;
}

// 尾巴的左边界：上半截和身子之间有空隙，下半截贴着身子
const tailEdge = (y: number) => (y < 138 ? 119 : y < 164 ? 119 + (y - 138) * 1.6 : y < 196 ? 160 : 153);

export function createSquirrel(sheet: { size: number[]; body: number[]; lid: number[]; shade?: number[] }, runs: boolean, random: () => number = Math.random): Squirrel {
  const between = (low: number, high: number) => low + (high - low) * random();
  const piece = ([x, y, w, h, ...art]: number[], cols: number, rows: number) => ({ from: [x, y, w, h], art, cols, rows });
  const LID = sheet.lid.slice(4);
  const puppet = createPuppet(sheet.size, [piece(sheet.body, 21, 21), piece(sheet.lid, 2, 3), ...(sheet.shade ? [piece(sheet.shade, 1, 1)] : [])]);
  const left = spring(3.2, 0.42);
  const right = spring(3, 0.42);
  const tail = spring(1.3, 0.34);
  const squash = spring(3.2, 0.42);
  const head = spring(2.6, 0.6);
  const face = spring(4.4, 0.9, 1); // 1 朝左，-1 朝右
  const springs = [left, right, tail, squash, head, face];
  const blink = blinker(between);
  let clock = random() * 10;
  let mood: Squirrel["mood"] = "sitting";
  let since = 0;
  let backAt = 0;
  let hops = 0;
  let x = 0;
  let earAt = clock + between(2, 5);
  let tailAt = clock + between(3, 7);
  let eating = 0; // 啃得多起劲
  let eatUntil = clock + between(1.5, 3);
  let eatAt = clock;
  const nose: Point = [0, 0];

  const start = (next: Squirrel["mood"]) => {
    mood = next;
    since = 0;
    hops = 0;
  };
  return {
    puppet,
    nose,
    get mood() {
      return mood;
    },
    get calm() {
      return mood === "away" || (mood === "sitting" && eating < 0.02 && still(springs));
    },
    get x() {
      return x;
    },
    startle() {
      if (mood !== "sitting") return;
      start(runs ? "leaving" : "startled");
      blink.now();
      squash.speed += runs ? 7 : 11;
      tail.speed += 5;
      left.goal = right.goal = 0.3; // 耳朵往后贴
      eatUntil = 0;
      eatAt = clock + between(3, 5);
      if (runs) backAt = clock + between(6, 10);
    },
    step(seconds, seat, pointer) {
      clock += seconds;
      since += seconds;
      let event: "left" | "landed" | null = null;
      let air = 0;
      let tilt = 0;
      const away = HOPS * HOP;
      if (mood === "leaving" || mood === "returning") {
        const leaving = mood === "leaving";
        face.goal = leaving ? -1 : 1;
        const run = Math.max(0, since - (leaving ? 0.16 : 0));
        const beat = AIR + REST;
        const hop = Math.min(HOPS, Math.floor(run / beat));
        const t = hop < HOPS ? clamp((run - hop * beat) / AIR, 0, 1) : 0;
        const gone = (hop + t) * HOP;
        x = leaving ? gone : away - gone;
        air = Math.sin(t * Math.PI) * 24;
        tilt = t && t < 1 ? 0.22 * Math.cos(t * Math.PI) : 0;
        tail.goal = t && t < 1 ? 0.24 : 0;
        const down = hop + (t === 1 ? 1 : 0);
        if (leaving && run > 0 && run - seconds <= 0) event = "left";
        if (down > hops) {
          hops = down;
          squash.speed += 6;
          if (!leaving && hops >= HOPS) event = "landed";
        }
        if (hops >= HOPS) {
          start(leaving ? "away" : "sitting");
          if (!leaving) left.goal = right.goal = tail.goal = 0;
        }
      }
      if (mood === "away" && clock > backAt - HOPS * (AIR + REST)) start("returning");
      if (mood === "startled" && since > 1.3) {
        start("sitting");
        left.goal = right.goal = 0;
      }
      squash.goal = mood === "startled" ? 0.8 : 0;
      head.goal = mood === "startled" ? 0.1 : 0;
      if (mood === "sitting") {
        x = 0;
        const close = pointer && Math.hypot(pointer[0] - nose[0], pointer[1] - nose[1]) < NEAR;
        if (close) left.goal = right.goal = clamp((pointer[0] - nose[0]) / 420, -0.2, 0.24);
        else if (clock > earAt) {
          // 多数时候是抖一下，偶尔转过去停一会儿
          const [ear, other] = random() < 0.5 ? [left, right] : [right, left];
          if (random() < 0.6) ear.speed += between(3, 5) * (random() < 0.5 ? -1 : 1);
          ear.goal = random() < 0.4 ? between(-0.14, 0.18) : 0;
          other.goal = 0;
          earAt = clock + between(1.8, 5);
        }
        if (clock > tailAt) {
          tail.speed += between(1.2, 2.4);
          tailAt = clock + between(4, 9);
        }
        if (clock > eatUntil && eatAt < eatUntil) eatAt = clock + between(2.5, 6);
        if (clock > eatAt && eatAt > eatUntil) eatUntil = clock + between(1.8, 3.6);
      }
      eating = clamp(eating + (mood === "sitting" && clock < eatUntil ? seconds : -seconds) / 0.35, 0, 1);
      settle(springs, seconds);
      const lids = blink.step(seconds);

      const breath = Math.sin(clock * 2.7);
      const chew = Math.sin(clock * 19) * eating;
      const nod = head.value + 0.07 * smooth(0, 1, eating) + 0.012 * chew + 0.012 * Math.sin(clock * 0.8);
      const tall = 1 + 0.008 * breath - 0.09 * squash.value;
      const wide = 1 + 0.06 * squash.value;
      const flip = face.value < 0 ? Math.min(-0.14, face.value) : Math.max(0.14, face.value);
      const sway = 0.045 * Math.sin(clock * 0.95) + tail.value;
      const [c, s] = [Math.cos(seat.angle), Math.sin(seat.angle)];
      const shape = (px: number, py: number): Point => {
        const onTail = smooth(-3, 7, px - tailEdge(py));
        if (onTail) {
          // 越往尾尖弯得越多
          const along = clamp(Math.hypot(px - TAIL[0], py - TAIL[1]) / 180, 0, 1.2);
          [px, py] = turned(px, py, TAIL, (sway * (0.35 + 0.9 * along) + 0.03 * Math.sin(clock * 1.7 - along * 2.4) * along) * onTail * smooth(0, 0.35, along));
        } else {
          if (py < 88) {
            const onRight = smooth(-3, 3, px - (60 - (py - 60) * 0.1));
            if (onRight) [px, py] = turned(px, py, RIGHT_EAR, right.value * onRight * (1 - smooth(52, 88, py)));
            if (onRight < 1) [px, py] = turned(px, py, LEFT_EAR, left.value * (1 - onRight) * (1 - smooth(44, 72, py)));
          }
          // 橡果和爪子凑到嘴边
          const held = 1 - smooth(20, 44, Math.hypot(px - 32, (py - 166) * 0.9));
          px += held * eating * 2.5;
          py += held * (-9 * eating - 1.6 * chew);
          const onHead = (1 - smooth(112, 142, py)) * (1 - smooth(96, 118, px));
          if (onHead) [px, py] = turned(px, py, HEAD, -nod * onHead);
          const jaw = 1 - smooth(4, 16, Math.hypot(px - MOUTH[0], py - MOUTH[1] - 6));
          py += jaw * 1.1 * chew;
        }
        const chest = smooth(110, 170, py) * (1 - smooth(190, 232, py));
        px = FEET[0] + (px - FEET[0]) * (wide + 0.008 * breath * chest);
        py = FEET[1] - (FEET[1] - py) * tall;
        if (tilt) [px, py] = turned(px, py, [FEET[0], 150], tilt);
        const lx = (px - FEET[0]) * SIZE * flip;
        const ly = (py - FEET[1]) * SIZE - air;
        return [seat.x + x + lx * c - ly * s, seat.y + lx * s + ly * c];
      };
      const alpha = mood === "away" ? 0 : 1;
      [nose[0], nose[1]] = shape(20, 112);
      puppet.pose(0, alpha ? shape : null, 1, alpha);
      puppet.pose(1, lids > 0.02 && alpha ? (px, py) => shape(px, LID[1] + (py - LID[1]) * lids) : null, 1, alpha);
      if (sheet.shade) {
        const [, , , , sx, sy, , sh] = sheet.shade;
        puppet.pose(2, alpha ? (px, py) => [seat.x + x + (px - sx - 40) * c - (py - sy - sh / 2 + 5) * s, seat.y + (px - sx - 40) * s + (py - sy - sh / 2 + 5) * c] : null, 1, alpha * (1 - air / 40));
      }
      return event;
    },
  };
}
