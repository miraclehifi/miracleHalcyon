// 12 秋雨的小船（season-scenes.md"插画版"）：船头挂一盏纸灯，小影子顶着一片大叶子坐在船里，船随水轻轻起伏。
// 鼠标的光离得太近，它就把叶子压低挡住脸，光走开 3 秒后再抬起来；点一下船晃几下。
// 除小影子（原画坐标 232×184，每个稿像素两格）外都用设计稿坐标；素材由 references/season-paint/autumn/web.mjs 导出
import type { Roof } from "./beads";
import type { Point } from "./kitten-rig";
import { blinker, clamp, settle, smooth, spring, turned } from "./motion";
import { createPuppet, type Puppet } from "./puppet";
import { RETURN, SHY } from "./shadow";

const PIVOT: Point = [935, 734]; // 船绕着哪里晃
const WATER = 728;
const HOOK: Point = [852, 630.5]; // 纸灯挂在哪
const LAMP: Point = [852, 655];
const KID: Point = [886, 640]; // 小影子原画的左上角
const SEAT: Point = [112, 172];
const HAND: Point = [206, 68]; // 举着叶柄的手
const TIP: Point = [13, 81];
const EDGE: Point[] = [[13, 79], [40, 60], [75, 24], [100, 14], [141, 9], [175, 27], [206, 62]]; // 叶面上沿
const LOW: Point[] = [[0, 84], [50, 82], [72, 77], [110, 70], [122, 62], [140, 55], [170, 47], [188, 48], [205, 66], [232, 84]]; // 叶面下沿

const lowAt = (x: number) => {
  const i = Math.max(1, LOW.findIndex(([at]) => at >= x));
  const [[x0, y0], [x1, y1]] = [LOW[i - 1], LOW[i]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};

export type BoatSheet = { size: number[] } & Record<"front" | "back" | "kid" | "pole" | "lamp" | "lids" | "halo" | "gleam" | "upside", number[]>;
export interface Boat {
  readonly puppet: Puppet;
  readonly mood: "sitting" | "hiding";
  readonly roof: Roof;
  readonly lamp: Point;
  readonly brightness: number;
  readonly tilt: number;
  step(seconds: number, shift: Point, lamp: Point | null): void; // shift 为手机上船挪开多少；lamp 为鼠标的光
  tap(point: Point): void;
}

export function createBoat(sheet: BoatSheet, random: () => number = Math.random): Boat {
  const between = (low: number, high: number) => low + (high - low) * random();
  const ORDER = ["gleam", "upside", "halo", "back", "pole", "lamp", "kid", "lids", "front"] as const;
  const GRID: Record<(typeof ORDER)[number], [number, number]> = { gleam: [4, 16], upside: [6, 8], halo: [1, 1], back: [2, 1], pole: [1, 2], lamp: [1, 2], kid: [16, 14], lids: [6, 4], front: [2, 1] };
  const puppet = createPuppet(sheet.size, ORDER.map((name) => ({ from: sheet[name].slice(0, 4), art: sheet[name].slice(4), cols: GRID[name][0], rows: GRID[name][1] })));
  const rock = spring(0.55, 0.13);
  const swing = spring(0.95, 0.09);
  const duck = spring(2.2, 0.6);
  const crouch = spring(2.8, 0.5);
  const springs = [rock, swing, duck, crouch];
  const blink = blinker(between);
  let clock = random() * 10;
  let sinceShy = 9;
  let duckUntil = 0;
  let glanceAt = clock + between(3, 6);
  let shift: Point = [0, 0];
  let brightness = 1;
  let tilt = 0;
  const lamp: Point = [...LAMP];
  let roof: Roof = { tip: TIP, edge: EDGE, ground: WATER, dry: true };

  return {
    puppet,
    lamp,
    get mood() {
      return sinceShy < RETURN ? "hiding" : "sitting";
    },
    get roof() {
      return roof;
    },
    get brightness() {
      return brightness;
    },
    get tilt() {
      return tilt;
    },
    tap([x]) {
      rock.speed += x < PIVOT[0] + shift[0] ? -0.26 : 0.26;
      duckUntil = clock + 0.9;
      blink.now();
    },
    step(seconds, to, light) {
      clock += seconds;
      sinceShy += seconds;
      shift = to;
      const [dx, dy] = shift;
      const away = light ? Math.hypot(light[0] - (KID[0] + 62 + dx), light[1] - (KID[1] + 44 + dy)) : Infinity;
      if (away < SHY) sinceShy = 0;
      duck.goal = sinceShy < RETURN ? 1 : clock < duckUntil ? 0.75 : 0;
      crouch.goal = duck.goal * 0.8;
      if (clock > glanceAt) {
        duck.speed -= between(0.8, 1.6); // 偶尔把叶子抬一抬，往外瞧
        glanceAt = clock + between(5, 11);
      }
      const roll = 0.011 * Math.sin(clock * 0.83 + 1) + 0.006 * Math.sin(clock * 1.37);
      const before = tilt;
      tilt = roll + rock.value;
      if (seconds) swing.speed -= (tilt - before) * 1.6;
      settle(springs, seconds);
      const lids = blink.step(seconds);
      const lift = 1.5 * Math.sin(clock * 1.05) + 0.7 * Math.sin(clock * 1.9 + 2);
      brightness = 0.93 + 0.05 * Math.sin(clock * 7.3) * Math.sin(clock * 2.1) + 0.02 * Math.sin(clock * 17);

      const onBoat = (x: number, y: number): Point => {
        const [px, py] = turned(x, y, PIVOT, tilt);
        return [px + dx, py + lift + dy];
      };
      const hung = swing.value + 0.03 * Math.sin(clock * 1.25);
      const onLamp = (x: number, y: number) => onBoat(...turned(x, y, HOOK, hung - tilt * 0.8));
      [lamp[0], lamp[1]] = onLamp(...LAMP);
      // 倒影和灯影留在水面上，只随波晃
      const ripple = (y: number) => clamp((y - WATER) / 40, 0, 1.4) * (1.5 * Math.sin(clock * 2.3 + y * 0.32) + 0.9 * Math.sin(clock * 3.7 - y * 0.21));
      const mirrored = (x: number, y: number): Point => {
        const [px, py] = turned(x, y, [PIVOT[0], WATER], -tilt * 0.7);
        return [px + dx + ripple(y) * 1.2, py - lift * 0.5 + dy];
      };
      const spread = (x: number, y: number): Point => [lamp[0] + (x - LAMP[0]) * (1 + 0.06 * Math.sin(clock * 1.6 + y * 0.1)) + ripple(y) * 1.8, y + dy];

      const breath = Math.sin(clock * 1.9);
      const tall = 1 + 0.014 * breath - 0.07 * crouch.value;
      const broad = 1 - 0.006 * breath + 0.035 * crouch.value;
      const kid = (px: number, py: number): Point => {
        const low = lowAt(px);
        const onLeaf = Math.max(1 - smooth(low, low + 14, py), smooth(204, 212, px) * (1 - smooth(76, 92, py)));
        if (onLeaf) {
          [px, py] = turned(px, py, HAND, (-0.13 * duck.value + 0.018 * Math.sin(clock * 1.1)) * onLeaf);
          py += 9 * duck.value * onLeaf;
        }
        px = SEAT[0] + (px - SEAT[0]) * broad;
        py = SEAT[1] - (SEAT[1] - py) * tall;
        [px, py] = turned(px, py, SEAT, -tilt * 0.5);
        return onBoat(KID[0] + px / 2, KID[1] + py / 2);
      };
      roof = { tip: kid(...TIP), edge: EDGE.map((point) => kid(...point)), ground: WATER + dy, dry: true };
      const [, , , , haloX, haloY, haloW, haloH] = sheet.halo;
      const put = (name: (typeof ORDER)[number], shape: ((x: number, y: number) => Point) | null, alpha = 1) => puppet.pose(ORDER.indexOf(name), shape, 1, alpha);
      put("gleam", spread, brightness);
      put("upside", mirrored);
      put("halo", (x, y) => [lamp[0] + x - haloX - haloW / 2, lamp[1] + y - haloY - haloH / 2], brightness);
      put("back", onBoat);
      put("pole", onBoat);
      put("lamp", onLamp);
      put("kid", kid);
      put("lids", lids > 0.02 ? kid : null, smooth(0, 0.6, lids));
      put("front", onBoat);
    },
  };
}
