// 居民的安排（season-scenes.md"16 种组合"居民一列）：谁出场、站哪、离开多久。纯函数，不碰页面
import type { Season, Weather } from "../../../../lib/reader/ambience";
import type { Look, Rect, Stage } from "../types";
import type { Idle } from "./moves";

export type Figure = "sparrow" | "sparrow-puffed" | "cat" | "cat-tail" | "squirrel" | "squirrel-hug" | "rabbit" | "rabbit-ears" | "shadow" | "prints";
export type Pose = "peek" | "umbrella" | "firefly" | "glimpse" | "moon" | "shelter" | "stars";
// 受惊后：fly 飞走、dash 窜开、hop 跳开、duck 缩下去、shut 闭上眼藏好、look 抬头看一眼、flick 甩一下尾巴
export type Reaction = "fly" | "dash" | "hop" | "duck" | "shut" | "look" | "flick";
// 造型相对脚下的范围，脸朝右时
export interface Box {
  left: number;
  right: number;
  up: number;
  down: number;
}
export interface Role {
  figure: Figure;
  pose?: Pose;
  home: "perch" | "ground";
  box: Box;
  at?: number; // 站在底部时离屏幕边多远（占宽度的比例）
  lean: number; // 站在枝条上时跟着枝条倾斜多少，0–1
  reaction: Reaction | null;
  idles: Idle[];
}

const box = (left: number, right: number, up: number, down = 0): Box => ({ left, right, up, down });
const shadow = (pose: Pose, size: Box, idles: Idle[], home: Role["home"] = "ground"): Role => ({
  figure: "shadow",
  pose,
  home,
  box: size,
  lean: 0,
  reaction: home === "ground" ? "duck" : "shut",
  idles,
});

const CAST: Record<Season, Record<Weather, Record<Look["scheme"], Role>>> = {
  spring: {
    clear: {
      light: { figure: "sparrow", home: "perch", box: box(28, 22, 38, 2), lean: 0.3, reaction: "fly", idles: ["blink", "tilt", "hop"] },
      dark: shadow("peek", box(26, 26, 34, 6), ["blink", "blink", "glance"], "perch"),
    },
    overcast: {
      light: { figure: "sparrow-puffed", home: "perch", box: box(25, 22, 38, 2), lean: 0.3, reaction: "fly", idles: ["ruffle", "tilt"] },
      dark: { ...shadow("umbrella", box(32, 48, 62), ["blink", "glance"]), at: 0.28 },
    },
  },
  summer: {
    clear: {
      light: { figure: "cat", home: "perch", box: box(46, 44, 38, 26), lean: 1, reaction: "look", idles: ["ear", "tail"] },
      dark: shadow("firefly", box(18, 58, 68), ["blink", "glance"]),
    },
    overcast: {
      light: { figure: "cat-tail", home: "perch", box: box(36, 36, 32, 42), lean: 0.5, reaction: "flick", idles: ["tail"] },
      dark: shadow("glimpse", box(18, 18, 46), ["blink"]),
    },
  },
  autumn: {
    clear: {
      light: { figure: "squirrel", home: "perch", box: box(36, 26, 58, 2), lean: 0.4, reaction: "dash", idles: ["blink", "nibble", "tail"] },
      dark: shadow("moon", box(18, 26, 46), ["blink", "blink", "sway"]),
    },
    overcast: {
      light: { figure: "squirrel-hug", home: "perch", box: box(60, 32, 46, 8), lean: 1, reaction: "dash", idles: ["shiver", "tail"] },
      dark: shadow("shelter", box(40, 46, 66), ["blink", "glance"]),
    },
  },
  winter: {
    clear: {
      light: { figure: "rabbit", home: "ground", box: box(37, 33, 62), lean: 0, reaction: "hop", idles: ["blink", "ear", "tilt"] },
      dark: shadow("stars", box(18, 20, 46), ["blink", "blink", "sway"]),
    },
    overcast: {
      light: { figure: "rabbit-ears", home: "ground", box: box(38, 38, 36), lean: 0, reaction: "duck", idles: ["ear"] },
      dark: { figure: "prints", home: "ground", box: box(6, 128, 14), lean: 0, reaction: null, idles: [] },
    },
  },
};
export const roleFor = ({ season, weather, scheme }: Look): Role => CAST[season][weather][scheme];

const between = (from: number, to: number, random: number) => from + (to - from) * random;
export const idleGap = (random = Math.random()): number => between(5000, 12_000, random);
export const awayFor = (random = Math.random()): number => between(6000, 10_000, random);
export const roamGap = (random = Math.random()): number => between(25_000, 40_000, random);
export const LIGHT_GONE_MS = 3000; // 暖光离开后多久回来
export const LIGHT_NEAR = 120;

const TEXT_GAP = 24;
const EDGE = 8;

export interface Spot {
  x: number;
  y: number;
  angle: number;
  facing: 1 | -1; // 1 朝右
  on: "perch" | "ground";
}
type Place = Pick<Stage, "width" | "header" | "avoid">;

export const areaOf = ({ x, y, facing }: Pick<Spot, "x" | "y" | "facing">, { left, right, up, down }: Box): Rect => ({
  left: x - (facing > 0 ? left : right),
  right: x + (facing > 0 ? right : left),
  top: y - up,
  bottom: y + down,
});
const clears = (area: Rect, avoid: Rect[]) =>
  avoid.every(({ left, top, right, bottom }) => area.right <= left - TEXT_GAP || area.left >= right + TEXT_GAP || area.bottom <= top - TEXT_GAP || area.top >= bottom + TEXT_GAP);
export function fits(spot: Pick<Spot, "x" | "y" | "facing">, size: Box, { width, header, avoid }: Place): boolean {
  const area = areaOf(spot, size);
  return area.left >= EDGE && area.right <= width - EDGE && area.top >= (header ?? 0) + EDGE && clears(area, avoid);
}

// 底部：先看偏好的一侧，从 at 处开始找第一个放得下的位置
const OFFSETS = [0.135, 0.1, 0.17, 0.07, 0.2, 0.25, 0.3, 0.4, 0.5];
export function groundSpot(size: Box, place: Place & Pick<Stage, "ground">, side: "left" | "right", at = OFFSETS[0]): Spot | null {
  for (const from of side === "left" ? [0, 1] : [1, 0]) {
    for (const offset of [at, ...OFFSETS]) {
      const spot: Spot = { x: place.width * Math.abs(from - offset), y: place.ground, angle: 0, facing: from ? -1 : 1, on: "ground" };
      if (fits(spot, size, place)) return spot;
    }
  }
  return null;
}

// 底部能走的几段（脚下位置的范围），从左到右；被文字隔断的地方分成两段
export function freeSpans(size: Box, { width, ground, avoid }: Place & Pick<Stage, "ground">): [number, number][] {
  const reach = Math.max(size.left, size.right);
  let spans: [number, number][] = [[EDGE + reach, width - EDGE - reach]];
  for (const { left, top, right, bottom } of avoid) {
    if (ground <= top - TEXT_GAP || ground - size.up >= bottom + TEXT_GAP) continue;
    spans = spans.flatMap(([from, to]): [number, number][] => [
      [from, Math.min(to, left - TEXT_GAP - reach)],
      [Math.max(from, right + TEXT_GAP + reach), to],
    ]);
  }
  return spans.filter(([from, to]) => to > from);
}

// 从 from 走到 to 依次经过的几段；中间被文字挡住时在一段末尾消失、下一段开头出现
export function route(spans: [number, number][], from: number, to: number): [number, number][] {
  const [low, high] = [Math.min(from, to), Math.max(from, to)];
  const legs = spans.map(([a, b]): [number, number] => [Math.max(a, low), Math.min(b, high)]).filter(([a, b]) => b - a > 1);
  return to > from ? legs : legs.reverse().map(([a, b]) => [b, a]);
}
