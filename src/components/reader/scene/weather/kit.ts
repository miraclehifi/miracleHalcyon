// 天气元素的公共部分：数量控制、淡入淡出、离屏小图
import type { Rect, Stage } from "../types";
import type { Recipe } from "./recipes";

// 一种天气元素。snap：直接到位（首次出现、换昼夜、减弱动效）；shown 为粒子的可见度，静物不用乘
export interface Element {
  aim(stage: Stage, recipe: Recipe, snap: boolean): void;
  frame(stage: Stage, seconds: number, shown: number): void;
}

export const TAU = Math.PI * 2;
const FILL_SECONDS = 1.8; // 新天气从无到满
const STATIC_SECONDS = 1.4; // 静物淡入淡出

export const between = (from: number, to: number) => from + Math.random() * (to - from);
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const ease = (t: number) => t * t * (3 - 2 * t);
// 点到矩形的距离，在里面为 0
export const clearance = (x: number, y: number, { left, top, right, bottom }: Rect) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
// 七成落在两侧：中间是文字，画了也会被淡掉
export const sideways = (width: number) => (Math.random() < 0.7 ? (Math.random() * 0.33 * width + (Math.random() < 0.5 ? 0 : 0.67 * width)) : Math.random() * width);

// 配方里的数量按 1600 宽给出；手机约 1/3，减弱动效再减半
export const population = (count: number, { width, compact, reduced }: Pick<Stage, "width" | "compact" | "reduced">): number =>
  Math.round(count * (compact ? 1 / 3 : clamp(width / 1600, 0.7, 1.5)) * (reduced ? 0.5 : 1));

export interface Mote {
  shown: number;
  fade: number; // 离开时每秒变淡多少
  leaving: boolean;
  once: boolean; // 点击产生的，不计入数量，落完就没了
}
// 一群粒子：目标减少时多出来的不再重生，2.5 秒内淡完；目标增加时陆续从入口补上。
// 落得慢的（雪、花瓣）用 midair 让一部分直接在半空淡入，不用等很久才落满
export function createFlock<T extends object>(make: (scattered: boolean) => T, midair = 0) {
  type Item = T & Mote;
  const motes: Item[] = [];
  let wanted = 0;
  let credit = 0;
  const add = (scattered: boolean, once = false, shown = 0): Item => {
    const mote = { ...make(scattered), shown, fade: between(0.4, 0.9), leaving: false, once };
    motes.push(mote);
    return mote;
  };
  return {
    motes,
    add,
    aim(count: number) {
      wanted = count;
    },
    snap(count: number) {
      wanted = count;
      motes.length = Math.min(motes.length, count);
      while (motes.length < count) add(true, false, 1);
    },
    // move 返回 true 表示落完
    step(seconds: number, move: (mote: Item) => boolean) {
      let staying = 0;
      for (const mote of motes) if (!mote.leaving && !mote.once) staying++;
      for (const mote of motes) {
        if (staying <= wanted) break;
        if (mote.leaving || mote.once) continue;
        mote.leaving = true;
        staying--;
      }
      credit = staying < wanted ? credit + (seconds * wanted) / FILL_SECONDS : 0;
      for (; credit >= 1 && staying < wanted; credit--, staying++) add(Math.random() < midair);
      for (let i = motes.length - 1; i >= 0; i--) {
        const mote = motes[i];
        mote.shown = clamp(mote.shown + seconds * (mote.leaving ? -mote.fade : 1.6));
        const done = move(mote);
        if (mote.leaving ? done || mote.shown === 0 : done && mote.once) {
          motes[i] = motes[motes.length - 1];
          motes.pop();
        } else if (done) Object.assign(mote, make(false), { shown: 0 });
      }
    },
  };
}

// 从一点向外推开；force 为中心处的速度（px/s）
export function push(motes: Iterable<{ x: number; y: number; vx: number; vy: number }>, x: number, y: number, radius: number, force: number): void {
  for (const mote of motes) {
    const dx = mote.x - x;
    const dy = mote.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > radius) continue;
    const speed = (force * (1 - distance / radius)) / distance;
    mote.vx += dx * speed;
    mote.vy += dy * speed;
  }
}

// 静物的可见度
export function createFade() {
  let target = 0;
  let value = 0;
  return {
    aim(on: boolean, snap: boolean) {
      target = on ? 1 : 0;
      if (snap) value = target;
    },
    step(seconds: number) {
      value = target > value ? Math.min(target, value + seconds / STATIC_SECONDS) : Math.max(target, value - seconds / STATIC_SECONDS);
      return ease(value);
    },
  };
}

export function offscreen(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  paint(canvas.getContext("2d")!);
  return canvas;
}
// 柔边光点，边长 64
export const softDot = (stage: Stage, token: string, core = 0.12) =>
  offscreen(64, 64, (context) => {
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, stage.color(token));
    glow.addColorStop(core, stage.color(token, 0.75));
    glow.addColorStop(0.4, stage.color(token, 0.2));
    glow.addColorStop(1, stage.color(token, 0));
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
  });
export const drawDot = (context: CanvasRenderingContext2D, dot: HTMLCanvasElement, x: number, y: number, radius: number) =>
  context.drawImage(dot, x - radius, y - radius, radius * 2, radius * 2);
