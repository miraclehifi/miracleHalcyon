// 03 春雨的麻雀（season-scenes.md"插画版"）：缩成一团闭眼淋雨，慢慢呼吸，隔一会儿打个抖；有人靠近或点一下，眯开一只眼、抖掉水珠。
// 原画坐标为 sparrow-puffed-full.png（703×666），素材由 references/season-paint/spring/residents.mjs 导出
import type { Point } from "./kitten-rig";
import { clamp, settle, smooth, spring, still, turned, type Seat } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

const SIZE = 98 / 703;
const FEET: Point = [272, 643];
const NECK: Point = [280, 300];
const RUMP: Point = [590, 320];
const EYE = [160, 130, 90, 74];
const BELLY = 560;
const NEAR = 150;

export interface Puffed {
  readonly puppet: Puppet;
  readonly mood: "dozing" | "watching";
  readonly calm: boolean;
  step(seconds: number, seat: Seat, pointer: Point | null): void;
  tap(): void;
}

export function createPuffed(random: () => number = Math.random): Puffed {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet([496, 284], [
    { from: [346, 0, 150, 26], art: [0, 0, 150, 26], cols: 1, rows: 1 },
    { from: [0, 0, 300, 284], art: [0, 0, 703, 666], cols: 18, rows: 17 },
    { from: [304, 0, 38, 32], art: EYE, cols: 2, rows: 2 },
  ]);
  const sink = spring(1.3, 0.8); // 把头往羽毛里埋
  const fluff = spring(2.4, 0.5);
  const open = spring(3.2, 0.95);
  const head = spring(3.6, 0.7);
  const tail = spring(3.6, 0.3);
  const springs = [sink, fluff, open, head, tail];
  let clock = random() * 10;
  let shake = 0; // 剩多少没抖完
  let force = 1;
  let watchUntil = 0;
  let shakeAt = clock + between(3, 6);
  let sinkAt = clock + between(6, 10);

  const shiver = (strength: number) => {
    shake = 1;
    force = strength;
    fluff.speed += 5 * strength;
    tail.speed += 6 * strength;
  };
  return {
    puppet,
    get mood() {
      return clock < watchUntil ? "watching" : "dozing";
    },
    get calm() {
      return !shake && still(springs);
    },
    tap() {
      shiver(1);
      watchUntil = clock + 2.4;
      shakeAt = clock + between(6, 11);
    },
    step(seconds, seat, pointer) {
      clock += seconds;
      const away = pointer ? Math.hypot(pointer[0] - seat.x, pointer[1] - (seat.y - 45)) : Infinity;
      if (away < NEAR) watchUntil = Math.max(watchUntil, clock + 0.8);
      const awake = clock < watchUntil;
      open.goal = awake ? 1 : 0;
      head.goal = awake && pointer ? clamp((pointer[1] - (seat.y - 70)) / 900, -0.07, 0.09) : 0;
      if (awake) sink.goal = 0;
      else if (clock > sinkAt) {
        sink.goal = sink.goal ? 0 : 1;
        sinkAt = clock + between(6, 12);
      }
      if (clock > shakeAt) {
        shiver(random() < 0.6 ? 0.45 : 0.9);
        shakeAt = clock + between(6, 12);
      }
      shake = Math.max(0, shake - seconds / 0.85);
      settle(springs, seconds);

      const breath = Math.sin(clock * 1.9);
      const wide = 1 + 0.011 * breath + 0.035 * fluff.value;
      const tall = 1 + 0.017 * breath + 0.02 * fluff.value - 0.022 * sink.value;
      const quiver = shake ? Math.sin(clock * 58) * 0.045 * force * smooth(0, 0.4, shake) : 0;
      const c = Math.cos(seat.angle);
      const s = Math.sin(seat.angle);
      const shape = (x: number, y: number): Point => {
        const onHead = 1 - smooth(170, 330, Math.hypot(x - 170, y - 150));
        if (onHead) {
          [x, y] = turned(x, y, NECK, (head.value + quiver * 1.3) * onHead);
          y += (sink.value * 24 - open.value * 8) * onHead;
        }
        const onTail = smooth(585, 640, x);
        if (onTail) [x, y] = turned(x, y, RUMP, (tail.value * 0.2 - seat.speed * 0.05) * onTail);
        const off = 1 - smooth(BELLY - 10, FEET[1] - 20, y); // 脚抓着枝条不动
        x += (x - 320) * (wide - 1) * off;
        y = y < BELLY ? BELLY - (BELLY - y) * tall : y;
        if (off) [x, y] = turned(x, y, FEET, (quiver * 0.7 + seat.speed * 0.018) * off);
        const dx = (x - FEET[0]) * SIZE;
        const dy = (y - FEET[1]) * SIZE;
        return [seat.x + dx * c - dy * s, seat.y + dx * s + dy * c];
      };
      puppet.pose(0, (x, y) => [seat.x + ((x - 75) * 0.44 + 4) * c - ((y - 13) * 0.42 + 4) * s, seat.y + ((x - 75) * 0.44 + 4) * s + ((y - 13) * 0.42 + 4) * c]);
      puppet.pose(1, shape);
      // 眯开：从一条缝往上睁
      const lid = clamp(open.value, 0, 1);
      puppet.pose(2, lid > 0.02 ? (x, y) => shape(x, EYE[1] + 44 + (y - EYE[1] - 44) * (0.3 + 0.7 * lid)) : null, 1, smooth(0, 0.35, lid));
    },
  };
}
