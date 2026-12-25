// 15 小雪的雪兔（season-scenes.md"插画版"）：埋在雪里只露出耳朵，右耳直、左耳折；耳朵朝有动静的地方转，点一下整个缩进雪里，过一会儿冒出来。
// 原画坐标为图集里的耳朵（248×230，每个稿像素两格），素材由 references/season-paint/winter/web.mjs 导出
import type { Point } from "./kitten-rig";
import { clamp, settle, smooth, spring, still, turned } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

export const EARS_AT: Point = [896, 664]; // 左上角在稿中的位置
const HEAD: Point = [958, 720];
const SIZE = 0.5;
const LEFT: Point = [94, 112];
const FOLD: Point = [92, 42];
const RIGHT: Point = [154, 112];
const DEEP = 96; // 缩进去要下沉多少
const NEAR = 230;
const SURFACE = 771; // 雪面以下的压到这条线上，不会从雪堆下面露出来

export interface Ears {
  readonly puppet: Puppet;
  readonly mood: "listening" | "ducking";
  readonly calm: boolean;
  readonly up: number; // 露出多少，0 为全在雪里
  step(seconds: number, pointer: Point | null, lift?: number): Point | null; // 冒出来那一刻返回雪面的位置
  duck(): void;
}

export function createEars(random: () => number = Math.random): Ears {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet([1072, 230], [
    { from: [0, 0, 248, 230], art: [0, 0, 248, 230], cols: 20, rows: 18 },
    { from: [252, 0, 408, 150], art: [0, 0, 204, 75], cols: 1, rows: 1 },
    { from: [664, 0, 408, 150], art: [0, 0, 204, 75], cols: 1, rows: 1 },
  ]);
  const up = spring(2.3, 0.5, 1);
  const left = spring(2.6, 0.45);
  const fold = spring(2.2, 0.35);
  const right = spring(2.8, 0.45);
  const springs = [up, left, fold, right];
  let clock = random() * 10;
  let outAt = 0; // 什么时候冒出来，0 为没有躲
  let turnAt = clock + between(2, 5);
  return {
    puppet,
    get mood() {
      return outAt ? "ducking" : "listening";
    },
    get calm() {
      return !outAt && still(springs);
    },
    get up() {
      return clamp(up.value, 0, 1);
    },
    duck() {
      if (outAt) return;
      outAt = clock + between(1.6, 2.6);
      up.goal = 0;
      fold.speed -= 5;
      right.speed += 4;
    },
    step(seconds, pointer, lift = 0) {
      clock += seconds;
      let popped: Point | null = null;
      if (outAt && clock > outAt) {
        outAt = 0;
        up.goal = 1;
        fold.speed += 6;
        popped = [HEAD[0], 750 + lift];
      }
      const close = pointer && Math.hypot(pointer[0] - HEAD[0], pointer[1] - HEAD[1] - lift) < NEAR;
      if (close) {
        left.goal = clamp((pointer[0] - HEAD[0]) / 460, -0.24, 0.2);
        right.goal = clamp((pointer[0] - HEAD[0]) / 420, -0.26, 0.28);
      } else if (clock > turnAt) {
        // 有时只抖一下，有时换个方向听
        if (random() < 0.4) right.speed += between(3, 5) * (random() < 0.5 ? -1 : 1);
        else [left.goal, right.goal] = [between(-0.12, 0.08), between(-0.16, 0.18)];
        if (random() < 0.5) fold.speed += between(2, 4);
        turnAt = clock + between(2.5, 6.5);
      }
      fold.goal = -left.goal * 0.5 + 0.03 * Math.sin(clock * 1.4);
      settle(springs, seconds);
      const hidden = 1 - clamp(up.value, -0.05, 1.12);
      const breath = Math.sin(clock * 2.2);
      const shape = (x: number, y: number): Point => {
        const ear = 1 - smooth(92, 122, y);
        if (ear) {
          const onRight = smooth(118, 134, x);
          if (onRight) [x, y] = turned(x, y, RIGHT, right.value * ear * onRight);
          else {
            const tip = 1 - smooth(62, 92, x);
            if (tip) [x, y] = turned(x, y, FOLD, fold.value * tip);
            [x, y] = turned(x, y, LEFT, left.value * ear);
          }
        }
        return [EARS_AT[0] + x * SIZE, Math.min(SURFACE, EARS_AT[1] + (y + breath * 0.9 * (1 - smooth(120, 170, y))) * SIZE + hidden * DEEP) + lift];
      };
      puppet.pose(0, hidden < 0.99 ? shape : null);
      const heap = (x: number, y: number): Point => [858 + x, 744 + y + lift];
      puppet.pose(1, lift ? null : heap);
      puppet.pose(2, lift ? heap : null);
      return popped;
    },
  };
}
