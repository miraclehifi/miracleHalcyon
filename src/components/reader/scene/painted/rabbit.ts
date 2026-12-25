// 13 雪后的雪兔（season-scenes.md"插画版"）：蹲在雪地上，鼻子一动一动，耳朵转来转去；点一下就转身跳进右侧枝条后面，6–10 秒后跳回来。
// 原画坐标为图集里的身体（280×222，每个稿像素两格），素材由 references/season-paint/winter/web.mjs 导出
import type { Point } from "./kitten-rig";
import { blinker, clamp, settle, smooth, spring, still, turned } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

export const RABBIT_AT: Point = [890, 658]; // 身体左上角在稿中的位置
const SIZE = 0.5;
const FEET: Point = [140, 214];
const GROUND: Point = [RABBIT_AT[0] + FEET[0] * SIZE, RABBIT_AT[1] + FEET[1] * SIZE];
const LID = [29.2, 100.6, 32.1, 29.5];
const FRONT_EAR: Point = [86, 80];
const BACK_EAR: Point = [57, 71];
const HOPS = 4;
const HOP = 78; // 一跳多远
const AIR = 0.4; // 一跳多久
const REST = 0.07;
const NEAR = 210;

export interface Rabbit {
  readonly puppet: Puppet;
  readonly mood: "sitting" | "leaving" | "away" | "returning";
  readonly calm: boolean;
  readonly x: number; // 离原来的位置多远
  step(seconds: number, pointer: Point | null, lift?: number): Point | null; // lift 为手机上雪地高低的差；返回这一刻落地的位置
  startle(): void;
}

// 两只耳朵挨得近，按中间那条空隙分开
const gap = (y: number) => (y < 31 ? 79 + y / 31 : 80 - (y - 31) * 0.4);

export function createRabbit(random: () => number = Math.random): Rabbit {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet([1130, 222], [
    { from: [338, 0, 492, 104], art: [0, 0, 246, 52], cols: 1, rows: 1 },
    { from: [0, 0, 280, 222], art: [0, 0, 280, 222], cols: 28, rows: 22 },
    { from: [284, 0, 50, 46], art: LID, cols: 2, rows: 2 },
    { from: [834, 0, 296, 44], art: [0, 0, 148, 22], cols: 1, rows: 1 },
  ]);
  const front = spring(2.8, 0.5);
  const back = spring(2.6, 0.5);
  const squash = spring(3.4, 0.4);
  const face = spring(4.2, 0.9, 1); // 1 朝左，-1 朝右
  const springs = [front, back, squash, face];
  const blink = blinker(between);
  let clock = random() * 10;
  let mood: Rabbit["mood"] = "sitting";
  let since = 0; // 这一段走了多久
  let backAt = 0;
  let earsAt = clock + between(2, 5);
  let sniffAt = clock + between(1, 3);
  let x = 0;
  let air = 0; // 离地多高
  let tilt = 0;
  let landed = 0;

  const start = (next: Rabbit["mood"]) => {
    mood = next;
    since = 0;
    landed = 0;
  };
  return {
    puppet,
    get mood() {
      return mood;
    },
    get calm() {
      return mood === "away" || (mood === "sitting" && still(springs));
    },
    get x() {
      return x;
    },
    startle() {
      if (mood !== "sitting") return;
      start("leaving");
      backAt = clock + between(6, 10);
      squash.speed += 7;
      front.goal = back.goal = 0.22; // 跑的时候耳朵往后贴
    },
    step(seconds, pointer, lift = 0) {
      clock += seconds;
      since += seconds;
      let touched: Point | null = null;
      const away = HOPS * HOP;
      air = 0;
      tilt = 0;
      if (mood === "leaving" || mood === "returning") {
        const leaving = mood === "leaving";
        face.goal = leaving ? -1 : 1;
        const run = Math.max(0, since - (leaving ? 0.12 : 0));
        const beat = AIR + REST;
        const hop = Math.min(HOPS, Math.floor(run / beat));
        const t = hop < HOPS ? clamp((run - hop * beat) / AIR, 0, 1) : 0;
        const gone = (hop + t) * HOP;
        x = leaving ? gone : away - gone;
        air = Math.sin(t * Math.PI) * 27;
        tilt = t && t < 1 ? 0.2 * Math.cos(t * Math.PI) : 0;
        const down = hop + (t === 1 ? 1 : 0);
        if (down > landed) {
          landed = down;
          squash.speed += 6;
          touched = [GROUND[0] + x, GROUND[1] + lift];
        }
        if (landed >= HOPS) {
          start(leaving ? "away" : "sitting");
          if (!leaving) front.goal = back.goal = 0;
        }
      }
      if (mood === "away" && clock > backAt - 2) start("returning");
      if (mood === "sitting") {
        x = 0;
        const head: Point = [RABBIT_AT[0] + 40, RABBIT_AT[1] + 40 + lift];
        const close = pointer && Math.hypot(pointer[0] - head[0], pointer[1] - head[1]) < NEAR;
        if (close) front.goal = back.goal = clamp((pointer[0] - head[0]) / 420, -0.3, 0.26); // 耳朵朝向鼠标
        else if (clock > earsAt) {
          const turn = between(-0.2, 0.18);
          front.goal = random() < 0.35 ? 0 : turn;
          back.goal = random() < 0.5 ? turn * 0.6 : 0;
          earsAt = clock + between(2.5, 7);
        }
      }
      settle(springs, seconds);
      const lids = blink.step(seconds);

      const breath = Math.sin(clock * 3.1);
      if (clock > sniffAt + 1.6) sniffAt = clock + between(1.5, 5);
      const sniff = clock > sniffAt ? Math.sin(clock * 26) * smooth(0, 0.2, clock - sniffAt) * (1 - smooth(1.2, 1.6, clock - sniffAt)) : 0;
      const tall = 1 + 0.008 * breath - 0.1 * squash.value;
      const wide = 1 + 0.07 * squash.value;
      const flip = face.value < 0 ? Math.min(-0.14, face.value) : Math.max(0.14, face.value);
      const shape = (px: number, py: number): Point => {
        const ear = 1 - smooth(60, 84, py);
        if (ear && px < 124) {
          const onFront = smooth(-5, 5, px - gap(py));
          if (onFront) [px, py] = turned(px, py, FRONT_EAR, front.value * ear * onFront);
          if (onFront < 1) [px, py] = turned(px, py, BACK_EAR, back.value * ear * (1 - onFront));
        }
        const nose = 1 - smooth(8, 26, Math.hypot(px - 7, py - 139));
        py += sniff * 1.5 * nose;
        const chest = smooth(60, 140, px) * (1 - smooth(120, 205, py));
        px = FEET[0] + (px - FEET[0]) * wide;
        py = FEET[1] - (FEET[1] - py) * (tall + 0.012 * breath * chest);
        [px, py] = turned(px, py, [FEET[0], 140], tilt);
        return [GROUND[0] + x + (px - FEET[0]) * SIZE * flip, GROUND[1] + lift + (py - FEET[1]) * SIZE - air];
      };
      // 藏到枝条后面时淡掉
      const alpha = mood === "away" ? 0 : 1 - smooth(away - 70, away, x);
      const flat = (left: number, top: number, shift = 0) => (px: number, py: number): Point => [left + px + shift, top + py + lift];
      puppet.pose(0, alpha ? flat(780, 743, x) : null, 1, alpha * (1 - air / 60) * (x ? 0.75 : 1));
      puppet.pose(1, alpha ? shape : null, 1, alpha);
      puppet.pose(2, lids > 0.02 && alpha ? (px, py) => shape(px, LID[1] + (py - LID[1]) * lids) : null, 1, alpha);
      puppet.pose(3, x ? null : flat(886, 762));
      return touched;
    },
  };
}
