// 02 夜樱的小影子（season-scenes.md"插画版"）：从一丛花后面探出头，眨眼、歪头张望；光太近就缩回花里，光走开 3 秒后再探出来。
// 原画坐标为 shadow-peek-full.png（704×562），素材由 references/season-paint/spring/residents.mjs 导出
import type { Point } from "./kitten-rig";
import { blinker, clamp, settle, smooth, spring, still, turned, type Seat } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

export const SHADOW_SHEET = [778, 263];
export const SHY = 120; // 光离这么近就躲
export const RETURN = 3; // 光走开几秒后回来
const SIZE = 138 / 704;
const ORIGIN: Point = [1308, 192]; // 原画左上角在稿中的位置
const BASE: Point = [356, 330]; // 身子埋在花里的地方，缩回去时往这里收
const HEAD: Point = [1378, 226]; // 量光有多近

export interface Peek {
  readonly puppet: Puppet;
  readonly mood: "peeking" | "hiding";
  readonly calm: boolean;
  step(seconds: number, seat: Seat, lamp: Point | null): void; // seat 为花丛此刻的位置，静止时为稿坐标 seat0
  tap(point: Point): void;
}

export function createPeek(rest: Point, random: () => number = Math.random): Peek {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet(SHADOW_SHEET, [
    { from: [233, 0, 202, 141], art: [130, 0, 460, 320], cols: 12, rows: 9 },
    { from: [439, 0, 97, 46], art: [235, 145, 220, 105], cols: 4, rows: 2 },
  ]);
  const up = spring(2.1, 0.55); // 0 藏好，1 探出头
  const lean = spring(1.7, 0.7);
  const nod = spring(2.6, 0.6);
  const springs = [up, lean, nod];
  const blink = blinker(between);
  let clock = random() * 10;
  let shyUntil = 0.4;
  let sinceShy = 0;
  let duckUntil = 0;
  let actAt = between(3, 6);
  up.goal = 0;

  return {
    puppet,
    get mood() {
      return up.goal > 0.8 ? "peeking" : "hiding";
    },
    get calm() {
      return still(springs);
    },
    tap([x]) {
      if (sinceShy < shyUntil) return;
      duckUntil = clock + 0.42; // 吓一跳，缩一下再看过来
      lean.goal = x < HEAD[0] ? -0.09 : 0.09;
      actAt = clock + between(3, 6);
      blink.now();
    },
    step(seconds, seat, lamp) {
      clock += seconds;
      sinceShy += seconds;
      const away = lamp ? Math.hypot(lamp[0] - HEAD[0], lamp[1] - HEAD[1]) : Infinity;
      if (away < SHY) {
        sinceShy = 0;
        shyUntil = RETURN;
      }
      const shy = sinceShy < shyUntil;
      up.goal = shy ? 0 : clock < duckUntil ? 0.42 : 1;
      if (clock > actAt && !shy) {
        // 换个方向张望，偶尔矮下去一点再起来
        lean.goal = lean.goal ? 0 : between(0.05, 0.11) * (random() < 0.6 ? -1 : 1);
        if (random() < 0.4) nod.speed += 5;
        actAt = clock + between(3.5, 8);
      }
      settle(springs, seconds);
      const lids = blink.step(seconds);

      const rise = clamp(up.value, 0, 1.12);
      const breath = Math.sin(clock * 1.9);
      const tall = (0.12 + 0.88 * rise) * (1 + 0.014 * breath) - 0.05 * nod.value;
      const wide = 1 + 0.12 * (1 - rise) - 0.006 * breath + 0.03 * nod.value;
      const c = Math.cos(seat.angle);
      const s = Math.sin(seat.angle);
      const shape = (x: number, y: number): Point => {
        const leaf = 1 - smooth(60, 105, y); // 头顶的枯叶慢半拍
        x += leaf * (lean.speed * -7 + 3 * Math.sin(clock * 1.3));
        y = BASE[1] - (BASE[1] - y) * tall;
        x = BASE[0] + (x - BASE[0]) * wide;
        [x, y] = turned(x, y, BASE, lean.value);
        const dx = ORIGIN[0] + x * SIZE - rest[0];
        const dy = ORIGIN[1] + (y + (1 - rise) * 40) * SIZE - rest[1];
        return [seat.x + dx * c - dy * s, seat.y + dx * s + dy * c];
      };
      const alpha = smooth(0.02, 0.22, rise);
      puppet.pose(0, alpha ? shape : null, 1, alpha);
      puppet.pose(1, lids && alpha ? shape : null, 1, lids * alpha);
    },
  };
}
