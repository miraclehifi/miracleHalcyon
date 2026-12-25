// 04 夜雨的小影子（season-scenes.md"插画版"）：撑着叶子站在水边，偶尔走几步；光太近就快步躲进暗处，光走开 3 秒后回来；点一下会把叶子压低。
// 原画坐标为 shadow-umbrella-full.png（520×597，脸朝左），素材由 references/season-paint/spring/residents.mjs 导出
import type { Roof } from "./beads";
import type { Point } from "./kitten-rig";
import { blinker, clamp, settle, smooth, spring, turned } from "./motion";
import { RETURN, SHADOW_SHEET, SHY } from "./peek";
import { createPuppet, type Puppet } from "./puppet";

const SIZE = 106 / 520;
const FOOT: Point = [320, 590];
const HAND: Point = [398, 395];
const TIP: Point = [6, 168]; // 叶尖
const EDGE: Point[] = [[6, 165], [60, 92], [150, 36], [270, 5], [390, 38], [440, 38], [496, 74]]; // 叶面上沿
const PACE = 26; // 散步，稿像素每秒
const HURRY = 95;
const STRIDE = 17; // 走一步多远

export interface Ground {
  from: number; // 能走的范围，稿坐标
  to: number;
  y: number;
}
export interface Umbrella {
  readonly puppet: Puppet;
  readonly mood: "standing" | "walking" | "hiding";
  readonly at: number;
  readonly roof: Roof | null; // 头顶的叶子，隐去时为 null
  step(seconds: number, ground: Ground, lamp: Point | null): void;
  tap(): void;
}

export function createUmbrella(random: () => number = Math.random): Umbrella {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet(SHADOW_SHEET, [
    { from: [628, 0, 150, 26], art: [0, 0, 150, 26], cols: 1, rows: 1 },
    { from: [0, 0, 229, 263], art: [0, 0, 520, 597], cols: 16, rows: 18 },
    { from: [540, 0, 84, 42], art: [175, 285, 190, 95], cols: 4, rows: 2 },
  ]);
  const face = spring(1.8, 0.85, 1); // 1 朝左，-1 朝右
  const tilt = spring(1.9, 0.4); // 叶子
  const crouch = spring(3, 0.55);
  const springs = [face, tilt, crouch];
  const blink = blinker(between);
  let clock = random() * 10;
  let x = NaN;
  let goal = NaN;
  let step = 0;
  let speed = 0;
  let shown = 0;
  let sinceShy = 9;
  let duckUntil = 0;
  let strollAt = clock + between(4, 8);
  let gone = false; // 躲好了
  let roof: Roof | null = null;

  return {
    puppet,
    get mood() {
      return sinceShy < RETURN ? "hiding" : speed > 4 ? "walking" : "standing";
    },
    get at() {
      return x;
    },
    get roof() {
      return roof;
    },
    tap() {
      duckUntil = clock + 1.1;
      tilt.speed -= 3;
      blink.now();
    },
    step(seconds, { from, to, y }, lamp) {
      clock += seconds;
      sinceShy += seconds;
      if (Number.isNaN(x)) x = goal = from + (to - from) * 0.55;
      const away = lamp ? Math.hypot(lamp[0] - x, lamp[1] - (y - 45)) : Infinity;
      if (away < SHY && !gone) {
        // 往暗处快走，边走边隐进夜色
        if (sinceShy >= RETURN) goal = clamp(x + (lamp![0] > x ? -1 : 1) * 110, from - 30, to + 30);
        sinceShy = 0;
      } else if (away < SHY + 30) sinceShy = Math.min(sinceShy, 0.01);
      const shy = sinceShy < RETURN;
      if (shy && shown <= 0) gone = true;
      if (!shy && gone) {
        gone = false;
        goal = from + (to - from) * between(0.25, 0.8); // 从躲的地方走回来
        strollAt = clock + between(6, 11);
      }
      if (!shy && clock > strollAt) {
        const span = to - from;
        const next = from + span * random();
        if (Math.abs(next - x) > span * 0.25) goal = next;
        strollAt = clock + between(7, 14);
      }
      shown = clamp(shown + (shy ? -seconds / 0.9 : seconds / 0.8), 0, 1);
      const left = goal - x;
      const ducked = clock < duckUntil;
      const want = ducked || Math.abs(left) < 0.6 ? 0 : (shy ? HURRY : PACE) * Math.sign(left) * clamp(Math.abs(left) / 9, 0.25, 1);
      const signed = speed * (want ? Math.sign(want) : 1);
      const now = signed + (want - signed) * (1 - Math.exp(-seconds * 7));
      if (want) x += now * seconds;
      speed = want ? Math.abs(now) : speed * Math.exp(-seconds * 9);
      step += (speed * seconds) / STRIDE;
      if (want) face.goal = want < 0 ? 1 : -1;
      crouch.goal = ducked ? 1 : 0;
      tilt.goal = ducked ? -0.13 : clamp(-speed * 0.0016, -0.1, 0);
      settle(springs, seconds);
      const lids = blink.step(seconds);

      const going = smooth(2, 16, speed);
      const swing = Math.sin(step * Math.PI);
      const hop = Math.abs(Math.cos(step * Math.PI)) * 13 * going;
      const breath = Math.sin(clock * 2);
      const tall = 1 + 0.013 * breath * (1 - going) - 0.11 * crouch.value;
      const wide = (1 - 0.006 * breath + 0.05 * crouch.value) * (face.value < 0 ? Math.min(-0.12, face.value) : Math.max(0.12, face.value));
      const rock = swing * 0.045 * going;
      const wind = 0.02 * Math.sin(clock * 0.9) + 0.014 * Math.sin(clock * 2.3 + 1);
      const shape = (px: number, py: number): Point => {
        // 叶子和叶柄绕着手转；叶柄挨着身子的部分不动，免得把毛带歪
        const low = 118 + 57 * (1 - smooth(150, 290, px)); // 叶面下沿：越靠叶尖越低
        const onLeaf = Math.max(1 - smooth(low, low + 50, py), smooth(404, 424, px) * (1 - smooth(90, 330, py)));
        const onLeft = smooth(528, 556, py) * (px < 285 ? 1 : 0);
        const onRight = smooth(536, 556, py) * (px >= 285 ? 1 : 0);
        if (onLeaf) {
          [px, py] = turned(px, py, HAND, (tilt.value + wind) * onLeaf);
          py += crouch.value * 52 * onLeaf;
        }
        const lift = onLeft * Math.max(0, swing) + onRight * Math.max(0, -swing);
        px += (onLeft - onRight) * -swing * 20 * going;
        py -= lift * 17 * going;
        const body = 1 - Math.max(onLeft, onRight);
        py -= hop * body;
        py = FOOT[1] - (FOOT[1] - py) * tall;
        [px, py] = turned(px, py, FOOT, rock * body);
        return [x + (px - FOOT[0]) * wide * SIZE, y + (py - FOOT[1]) * SIZE];
      };
      const alpha = smooth(0, 1, shown);
      roof = alpha > 0.6 ? { tip: shape(...TIP), edge: EDGE.map(([px, py]) => shape(px, py)), ground: y + 3 } : null;
      puppet.pose(0, (px, py) => [x + (px - 75) * 0.62, y + (py - 13) * 0.7], 1, alpha * 0.9);
      puppet.pose(1, alpha ? shape : null, 1, alpha);
      puppet.pose(2, lids && alpha ? shape : null, 1, lids * alpha);
    },
  };
}
