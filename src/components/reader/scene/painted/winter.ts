// 冬季的清单（season-scenes.md"插画版"）：13 雪后、14 寒星、15 小雪、16 夜雪。
// 四种积雪和配色调不出来，所以每种组合各有一套枝叶（Scene.wear），只下载正在看的那套；排布是同一份，换的时候枝条还在原处
import earsUrl from "../../../../assets/season/winter/ears.webp?url";
import frostSmallUrl from "../../../../assets/season/winter/frost-small.webp?url";
import frostUrl from "../../../../assets/season/winter/frost.webp?url";
import gazerSnowUrl from "../../../../assets/season/winter/gazer-snow.webp?url";
import gazerUrl from "../../../../assets/season/winter/gazer.webp?url";
import heavySmallUrl from "../../../../assets/season/winter/heavy-small.webp?url";
import heavyUrl from "../../../../assets/season/winter/heavy.webp?url";
import meltSmallUrl from "../../../../assets/season/winter/melt-small.webp?url";
import meltUrl from "../../../../assets/season/winter/melt.webp?url";
import rabbitUrl from "../../../../assets/season/winter/rabbit.webp?url";
import snowSmallUrl from "../../../../assets/season/winter/snow-small.webp?url";
import snowUrl from "../../../../assets/season/winter/snow.webp?url";
import { createEars } from "./ears";
import type { FoliageData, Habit } from "./foliage";
import type { Point } from "./kitten-rig";
import type { Cast, PartName, Resident, Scene, Sky, Wear } from "./live";
import { clamp } from "./motion";
import { loadImage, type Painter, type Place } from "./painter";
import { createPuppet } from "./puppet";
import { createRabbit } from "./rabbit";
import { createShadow } from "./shadow";
import { createSnowfall, type FlakeLayer, type SnowLook } from "./snowfall";
import { createStars } from "./stars";
import { WINTER_LAMP } from "./tone";
import type { Around } from "./wet";
import frostData from "./winter/frost.json";
import heavyData from "./winter/heavy.json";
import meltData from "./winter/melt.json";
import snowData from "./winter/snow.json";

// 骨架的紧凑写法，见 references/season-paint/winter/atlas.mjs
interface Branches {
  limbs: number[][][];
  limbWood: number[][];
  twigs: [p: number[][], on: number[], front: number, half: number, skin: number[] | null][];
  tops: number[][]; // 图集 x, y, 宽, 高 | 中心 x, y | 根 x, y | 朝上 -1、朝下 1 | 长在哪簇的哪里 | 前后 | 掉哪种雪块，0 为不掉 | 贴在枝上不摆
  drips?: number[][]; // 冰凌尖 x, y | 挂在哪根枝干
}
interface Packed extends Record<PartName, Branches> {
  size: number[];
  lumps: number[][];
}
export function unpack({ size, lumps, ...parts }: Packed): Record<PartName, FoliageData> {
  const open = ({ limbs, limbWood, twigs, tops }: Branches): FoliageData => {
    const [, , , , scale] = limbWood[0];
    return {
      size,
      limbs,
      limbWood,
      twigs: twigs.map(([p, on, front, half, skin]) => ({ p, on, front, half, ...(skin && { skin }) })),
      tops: tops.map(([ax, ay, w, h, cx, cy, rx, ry, down, twig, u, front, kind, stiff]) => ({
        at: [ax, ay, w, h, cx, cy, 0, 1 / scale],
        root: [rx, ry],
        dir: (down * Math.PI) / 2,
        twig,
        u,
        front,
        ...(kind ? { petal: [...lumps[kind - 1], cx, cy, 0, 1 / scale] } : { keeps: true }),
        stiff: Boolean(stiff),
      })),
    };
  };
  return { left: open(parts.left), right: open(parts.right), branch: open(parts.branch) };
}
const wear = (packed: unknown, image: string, small: string): Wear => ({ images: { left: image, right: image, branch: image }, small, data: unpack(packed as Packed) });

const SNOWY: Habit = { turn: 0, gravity: 560, drift: 0.35, flutter: 0, inward: 0, regrow: [14, 24], clump: true };

const FOOT = 766; // 居民站在稿中的高度
const ENTRY = 80; // 窄屏：离底边多高，让出季节入口（CSS 像素）

// 雪地：落下的雪、扬起的雪末，以及稿坐标到画布的换算。每位居民一份
function yard({ bench }: Painter, look: SnowLook) {
  const fall = createSnowfall(bench, look);
  let place: Place = { x: 0, y: 0, scale: 1 };
  let lift = 0;
  return {
    fall,
    get lift() {
      return lift; // 窄屏的雪地比稿中高多少或低多少
    },
    get place() {
      return place;
    },
    on: ([x, y]: Point): Point => [place.x + x * place.scale, place.y + y * place.scale],
    stand(floor: number, wide: boolean) {
      lift = wide ? 0 : floor - ENTRY / place.scale - FOOT;
    },
    sky(more: Partial<Sky> = {}): Sky {
      return {
        step(seconds, around, places) {
          place = places.right;
          fall.step(seconds);
          more.step?.(seconds, around, places);
        },
        front(around, alpha) {
          more.front?.(around, alpha);
          fall.front(around, alpha, look.night ? { y: place.y + (FOOT + lift - 36) * place.scale, scale: place.scale } : undefined);
        },
        tap: more.tap ?? ((x, y) => fall.push(x, y)),
        loose: (x, y, scale) => fall.burst(x, y, 9, scale),
        land: (x, y, scale) => fall.burst(x, y, 16, scale * 1.15),
      };
    },
  };
}

const DAYLIGHT: SnowLook["color"] = [1, 1, 1];
const MOONLIGHT: SnowLook["color"] = [0.8, 0.86, 0.96];

const ASIDE = 235; // 窄屏上兔子往右挪，不挡住小屋

const dusk: Scene = {
  wear: wear(meltData, meltUrl, meltSmallUrl),
  full: true,
  shed: [2, 1],
  async resident(painter, { branch }) {
    const ground = yard(painter, { night: false, color: [1, 0.96, 0.95], layers: [] });
    const { fall } = ground;
    const rabbit = createRabbit();
    const view = painter.addFoliage(await loadImage(rabbitUrl), rabbit.puppet, true);
    const drips = (meltData as unknown as Packed).branch.drips ?? [];
    let dripIn = 1.2;
    let aside = 0;
    return {
      behind: true,
      get calm() {
        return rabbit.calm && !fall.bits;
      },
      get mood() {
        return rabbit.mood;
      },
      step(seconds, { pointer, floor, wide }) {
        ground.stand(floor, wide);
        const { place, lift } = ground;
        aside = wide ? 0 : ASIDE;
        const landed = rabbit.step(seconds, pointer && [pointer[0] - aside, pointer[1]], lift);
        if (landed) fall.burst(...ground.on([landed[0] + aside, landed[1]]), 14, place.scale);
        // 冰凌化水：挨个滴，滴到雪地上
        if (drips.length && (dripIn -= seconds) < 0) {
          dripIn = 0.7 + Math.random() * 2.4;
          const [x, y, on] = drips[Math.floor(Math.random() * drips.length)];
          const tip = branch.ride(on, [x, y]);
          if (tip) fall.drip(...ground.on(tip), ground.on([0, FOOT + lift + 14])[1], place.scale);
        }
      },
      tap: rabbit.startle,
      draw: ({ x, y, scale }) => view.draw({ x: x + aside * scale, y, scale }),
      sky: ground.sky({ tap: () => {} }),
    };
  },
};

const GAZER: Point = [964.6, 766]; // 小影子坐在稿中的哪里
const GROWN = 116 / 94; // 比夏季 08 的大多少

const stars: Scene = {
  wear: wear(frostData, frostUrl, frostSmallUrl),
  tone: WINTER_LAMP,
  full: true,
  async resident(painter) {
    const ground = yard(painter, { night: true, color: [0.86, 0.92, 1], layers: [{ count: 60, size: [0.6, 1.5], speed: [5, 14], alpha: 0.8, floor: 0.4 }] });
    const { fall } = ground;
    const night = createStars(painter.bench);
    const shadow = createShadow("thunder", [GAZER[0], GAZER[0]]);
    const [body, snow] = await Promise.all([loadImage(gazerUrl), loadImage(gazerSnowUrl)]);
    const view = painter.addFoliage(body, shadow.puppet, true);
    const heap = createPuppet([824, 100], [{ from: [0, 0, 340, 64], art: [0, 0, 170, 32], cols: 1, rows: 1 }]);
    const shade = createPuppet([824, 100], [{ from: [344, 0, 480, 100], art: [0, 0, 240, 50], cols: 1, rows: 1 }]);
    const [cover, dark] = [heap, shade].map((sheet) => painter.addFoliage(snow, sheet, true));
    let here = 1; // 影子跟着它来去
    let sky: Around | null = null;
    // 它按夏季的大小动，画的时候以脚下为中心放大；鼠标、流星的位置先换算回去
    const shrunk = ([x, y]: Point): Point => [GAZER[0] + (x - GAZER[0]) / GROWN, GAZER[1] + (y - GAZER[1] - ground.lift) / GROWN];
    return {
      behind: true,
      calm: false,
      get mood() {
        return shadow.mood;
      },
      step(seconds, { lamp, floor, wide }) {
        ground.stand(floor, wide);
        const { place, lift } = ground;
        const { meteor } = night;
        const [hx, hy] = [GAZER[0] + (shadow.head[0] - GAZER[0]) * GROWN, GAZER[1] + lift + (shadow.head[1] - GAZER[1]) * GROWN];
        const near: Point | null = lamp && [shadow.head[0] + lamp[0] - hx, shadow.head[1] + lamp[1] - hy]; // 离多远按放大后的算
        shadow.step(seconds, { x: GAZER[0], y: GAZER[1], angle: 0, speed: 0 }, { lamp: near, look: meteor && shrunk([(meteor[0] - place.x) / place.scale, (meteor[1] - place.y) / place.scale]) });
        heap.pose(0, (x, y) => [880 + x, 754 + y + lift]);
        here = clamp(here + (shadow.mood === "hiding" ? -seconds : seconds) / 0.5, 0, 1);
        shade.pose(0, (x, y) => [840 + x, 740 + y + lift], 1, here);
      },
      tap: shadow.startle,
      draw(place, alpha) {
        const { x, y, scale } = place;
        if (sky) night.draw(sky, alpha); // 星星在枝条后面
        dark.draw(place);
        view.draw({ x: x + GAZER[0] * scale * (1 - GROWN), y: y + (GAZER[1] * (1 - GROWN) + ground.lift) * scale, scale: scale * GROWN });
        cover.draw(place);
      },
      sky: ground.sky({
        step(seconds, around) {
          sky = around;
          night.step(seconds, around);
        },
        tap(x, y) {
          night.shoot([x, y]);
          fall.glitter(x, y, 34, ground.place.scale);
        },
      }),
    };
  },
};

const LIGHT_SNOW: FlakeLayer[] = [
  { count: 260, size: [0.8, 2], speed: [22, 52], alpha: 0.95 },
  { count: 70, size: [2, 3.6], speed: [34, 62], alpha: 0.85 },
  { count: 34, size: [3.4, 5.2], speed: [26, 44], alpha: 0.95, crystal: true },
];
const light: Scene = {
  wear: wear(snowData, snowUrl, snowSmallUrl),
  full: true,
  shed: [2, 1],
  async resident(painter) {
    const ground = yard(painter, { night: false, color: DAYLIGHT, layers: LIGHT_SNOW });
    const ears = createEars();
    const view = painter.addFoliage(await loadImage(earsUrl), ears.puppet, true);
    return {
      behind: true,
      calm: false,
      get mood() {
        return ears.mood;
      },
      step(seconds, { pointer, floor, wide }) {
        ground.stand(floor, wide);
        const popped = ears.step(seconds, pointer, ground.lift);
        if (popped) ground.fall.burst(...ground.on(popped), 26, ground.place.scale * 1.2);
      },
      tap() {
        if (ears.mood === "listening") ground.fall.burst(...ground.on([958, 750 + ground.lift]), 12, ground.place.scale);
        ears.duck();
      },
      draw: view.draw,
      sky: ground.sky(),
    };
  },
};

// 大雪只在暖光里又密又亮：后两层灯照不到就看不见
const HEAVY_SNOW: FlakeLayer[] = [
  { count: 460, size: [0.8, 2.1], speed: [42, 84], alpha: 0.9, floor: 0.42 },
  { count: 150, size: [2.2, 4.4], speed: [58, 98], alpha: 0.8, floor: 0.34 },
  { count: 150, size: [3.4, 5.6], speed: [40, 66], alpha: 1, crystal: true, floor: 0.4 },
  { count: 3200, size: [0.7, 1.7], speed: [38, 80], alpha: 1 },
  { count: 900, size: [1.6, 3], speed: [50, 90], alpha: 1 },
];
const deep: Scene = {
  wear: wear(heavyData, heavyUrl, heavySmallUrl),
  tone: WINTER_LAMP,
  full: true,
  shed: [3, 1],
  async resident(painter): Promise<Resident> {
    const ground = yard(painter, { night: true, color: MOONLIGHT, layers: HEAVY_SNOW });
    return { calm: false, mood: "gone", step: (_, { floor, wide }) => ground.stand(floor, wide), tap() {}, draw() {}, sky: ground.sky() }; // 只有画在远景里的脚印
  },
};

export const cast: Cast = {
  ...dusk.wear!,
  habit: SNOWY,
  narrow: { left: 1050, top: 60, width: 390 },
  scene: ({ weather, scheme }) => (weather === "clear" ? (scheme === "light" ? dusk : stars) : scheme === "light" ? light : deep),
};
