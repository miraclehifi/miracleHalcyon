// 春季居民共用的动作工具：弹簧、缓动、绕点旋转
import type { Point } from "./kitten-rig";

// 枝条上某处此刻的位置（Foliage.carry）
export interface Seat {
  x: number;
  y: number;
  angle: number;
  speed: number;
}
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
export interface Spring {
  value: number;
  speed: number;
  goal: number;
  step(seconds: number): void;
}
export const spring = (hertz: number, ratio: number, value = 0): Spring => {
  const stiffness = (hertz * 2 * Math.PI) ** 2;
  const damping = 2 * ratio * hertz * 2 * Math.PI;
  return {
    value,
    speed: 0,
    goal: value,
    step(seconds) {
      this.speed += ((this.goal - this.value) * stiffness - this.speed * damping) * seconds;
      this.value += this.speed * seconds;
    },
  };
};
export const settle = (springs: Spring[], seconds: number) => {
  for (let left = seconds; left > 0; left -= 1 / 120) for (const one of springs) one.step(Math.min(left, 1 / 120));
};
export const still = (springs: Spring[]) => springs.every(({ value, speed, goal }) => Math.abs(speed) < 0.12 && Math.abs(goal - value) < 0.02);
export const turned = (x: number, y: number, [px, py]: Point, angle: number): Point => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c];
};
// 眨眼：clock 到点就眨一下；返回此刻眼皮盖住多少，0 为睁开
export const blinker = (between: (low: number, high: number) => number, every: [number, number] = [2.4, 6]) => {
  let clock = 0;
  let at = between(1, 3);
  let since = 1;
  return {
    now() {
      at = clock;
    },
    step(seconds: number) {
      clock += seconds;
      since += seconds / 0.18;
      if (clock >= at) {
        since = 0;
        at = clock + (between(0, 1) < 0.2 ? 0.32 : between(...every));
      }
      return since < 1 ? smooth(0, 0.3, since) * (1 - smooth(0.7, 1, since)) : 0;
    },
  };
};
