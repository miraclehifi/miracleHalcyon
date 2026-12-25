// 秋季的清单（season-scenes.md"插画版"）：09 秋阳、10 秋月、11 湖雨、12 秋雨。
// 09、10、12 是同一副枫枝，昼夜只换着色器；11 是芦苇湖，自带一套枝叶，没有风，只有雨点敲在苇叶上
import afloatUrl from "../../../../assets/season/autumn/afloat.webp?url";
import boatUrl from "../../../../assets/season/autumn/boat.webp?url";
import dockUrl from "../../../../assets/season/autumn/dock.webp?url";
import mapleBranchUrl from "../../../../assets/season/autumn/maple-branch.webp?url";
import mapleSmallUrl from "../../../../assets/season/autumn/maple-branch-small.webp?url";
import mapleLeftUrl from "../../../../assets/season/autumn/maple-left.webp?url";
import mapleRightUrl from "../../../../assets/season/autumn/maple-right.webp?url";
import reedsBranchUrl from "../../../../assets/season/autumn/reeds-branch.webp?url";
import reedsSmallUrl from "../../../../assets/season/autumn/reeds-branch-small.webp?url";
import reedsLeftUrl from "../../../../assets/season/autumn/reeds-left.webp?url";
import reedsRightUrl from "../../../../assets/season/autumn/reeds-right.webp?url";
import squirrelRainUrl from "../../../../assets/season/autumn/squirrel-rain.webp?url";
import squirrelSunUrl from "../../../../assets/season/autumn/squirrel-sun.webp?url";
import shadowUrl from "../../../../assets/season/summer/shadow-thunder.webp?url";
import cells from "./autumn/cells.json";
import mapleData from "./autumn/maple.json";
import reedsData from "./autumn/reeds.json";
import type { Roof } from "./beads";
import { createBoat } from "./boat";
import type { FoliageData } from "./foliage";
import type { Point } from "./kitten-rig";
import type { Cast, PartName, Scene, Wear } from "./live";
import { settle, spring, turned } from "./motion";
import { loadImage } from "./painter";
import { createPuppet } from "./puppet";
import { createShadow } from "./shadow";
import { createSquirrel } from "./squirrel";
import { AUTUMN_NIGHT, AUTUMN_RAIN_NIGHT } from "./tone";
import { createWet } from "./wet";

// 骨架的紧凑写法，见 references/season-paint/autumn/atlas.mjs
interface Branches {
  size: number[];
  scale: number; // 每个稿像素合多少图集像素
  limbs: number[][][];
  limbWood: number[][];
  twigs: [p: number[][], on: number[], front: number, half: number, skin: number[] | null][];
  tops: number[][]; // 图集 x, y, 宽, 高 | 中心 x, y | 根 x, y | 朝向 | 长在哪根小枝的哪里 | 前后 | 掉下来的是哪种散叶（0 为不掉）、中心 x, y、旋转、大小
  loose: number[][];
  beads?: number[][];
}
export const unpack = ({ size, scale, limbs, limbWood, twigs, tops, loose }: Branches): FoliageData => ({
  size,
  limbs,
  limbWood: limbWood.map((wood) => [...wood, scale]),
  twigs: twigs.map(([p, on, front, half, skin]) => ({ p, on, front, half, ...(skin && { skin }) })),
  tops: tops.map(([ax, ay, w, h, cx, cy, rx, ry, dir, twig, u, front, kind, ...fallen]) => ({
    at: [ax, ay, w, h, cx, cy, 0, 1 / scale],
    root: [rx, ry],
    dir,
    twig,
    u,
    front,
    ...(kind ? { petal: [...loose[kind - 1], ...fallen] } : { keeps: true }),
  })),
});
const maple = mapleData as unknown as Record<PartName, Branches>;
const reeds = reedsData as unknown as Record<PartName | "narrow", Branches>;
const each = <T>(make: (name: PartName) => T): Record<PartName, T> => ({ left: make("left"), right: make("right"), branch: make("branch") });

const PERCH: Point = [1350, 304]; // 09 松鼠坐在枝上的哪里
const sun: Scene = {
  shed: [6, 3],
  drizzle: [3, 7],
  async resident(painter, { branch }) {
    const squirrel = createSquirrel(cells["squirrel-sun"], true);
    const view = painter.addFoliage(await loadImage(squirrelSunUrl), squirrel.puppet, true);
    return {
      get calm() {
        return squirrel.calm;
      },
      get mood() {
        return squirrel.mood;
      },
      step(seconds, { pointer }) {
        const event = squirrel.step(seconds, branch.carry(0, PERCH), pointer);
        if (!event) return;
        branch.poke(PERCH[0] + 10, PERCH[1], event === "left" ? 0.55 : 0.75); // 蹬一下枝条，抖落几片
        if (event === "left") branch.shed(PERCH[0] - 60, PERCH[1], 2);
      },
      tap: squirrel.startle,
      draw: view.draw,
    };
  },
};

const LOOKOUT: Point = [1381, 304.5]; // 10 小影子坐在枝上的哪里
const moon: Scene = {
  tone: AUTUMN_NIGHT,
  shed: [6, 3],
  drizzle: [3.5, 8],
  moon: { wide: [1046, 150, 1], tall: [634, 566, 0.74] },
  async resident(painter, { branch }) {
    const shadow = createShadow("thunder", [LOOKOUT[0], LOOKOUT[0]]);
    const view = painter.addFoliage(await loadImage(shadowUrl), shadow.puppet, true);
    return {
      calm: false,
      get mood() {
        return shadow.mood;
      },
      step(seconds, { lamp }) {
        shadow.step(seconds, branch.carry(0, LOOKOUT), { lamp, look: null });
      },
      tap() {
        shadow.startle();
        branch.shed(1085, 175, 1); // 从月亮前面飘过一片，成剪影
      },
      draw: view.draw,
    };
  },
};

const DOCK = 708; // 栈桥的桥面
const HUB: Point = [1262, 548]; // 荷叶的叶心，长在叶柄梢上
const BRIM: Point[] = [[1145, 562], [1166, 535], [1205, 523], [1245, 513], [1300, 521], [1352, 526], [1371, 548]]; // 荷叶上沿，从滴水的叶尖起
const lake: Scene = {
  wear: {
    images: { left: reedsLeftUrl, right: reedsRightUrl, branch: reedsBranchUrl },
    small: reedsSmallUrl,
    data: each((name) => unpack(reeds[name])),
    phone: unpack(reeds.narrow),
  } satisfies Wear,
  habit: { wind: 0.1, patter: 26 },
  narrow: { left: 1050, top: 410, width: 390 },
  puddles: { night: false, list: [], lake: { top: 690, low: 812 }, slant: 0.12, floats: 1 },
  async resident(painter, { branch }) {
    const [planks, coat] = await Promise.all([loadImage(dockUrl), loadImage(squirrelRainUrl)]);
    const { size, ...parts } = cells.dock;
    const sheet = (...names: (keyof typeof parts)[]) => createPuppet(size, names.map((name) => ({ from: parts[name].slice(0, 4), art: parts[name].slice(4), cols: 1, rows: 1 })));
    const dock = sheet("mirror", "dock", "shade");
    const leaf = sheet("leaf");
    const squirrel = createSquirrel(cells["squirrel-rain"], false);
    const views = [painter.addFoliage(planks, dock, true), painter.addFoliage(coat, squirrel.puppet, true), painter.addFoliage(planks, leaf, true)];
    for (const i of [1, 2]) dock.pose(i, (x, y) => [x, y]);
    const tip = spring(1.1, 0.16);
    const dip = spring(1.5, 0.2);
    let clock = 0;
    let hitIn = 0;
    let roof: Roof | null = null;
    return {
      calm: false,
      get mood() {
        return squirrel.mood;
      },
      get roof() {
        return roof;
      },
      step(seconds, { pointer }) {
        clock += seconds;
        dock.pose(0, (x, y) => [x + 0.8 * Math.sin(clock * 1.9 + y), y]);
        squirrel.step(seconds, { x: 1238, y: DOCK + 1.5, angle: 0, speed: 0 }, pointer);
        // 荷叶跟着叶柄动，雨点一下一下敲得它轻轻晃
        if ((hitIn -= seconds) < 0) {
          hitIn = 0.12 + Math.random() * 0.5;
          tip.speed += (Math.random() - 0.5) * 0.12;
          dip.speed += Math.random() * 5;
        }
        settle([tip, dip], seconds);
        const seat = branch.carry(0, HUB);
        const place = (x: number, y: number): Point => {
          const [px, py] = turned(x, y, HUB, seat.angle * 0.5 + tip.value);
          return [px + seat.x - HUB[0], py + seat.y - HUB[1] + dip.value];
        };
        leaf.pose(0, place);
        roof = { tip: place(...BRIM[0]), edge: BRIM.map((point) => place(...point)), ground: DOCK, dry: true };
      },
      tap(point) {
        squirrel.startle();
        tip.speed += point[0] < HUB[0] ? -0.5 : 0.5;
        dip.speed += 30;
      },
      draw(place) {
        for (const view of views) view.draw(place);
      },
    };
  },
};

const ASIDE = 48; // 手机：船挪到枝条左下方的水面
const WATERLINE = 726;
const lamplight: Scene = {
  tone: AUTUMN_RAIN_NIGHT,
  habit: { gravity: 380, drift: 0.8, flutter: 1.2, inward: 12 }, // 叶子沾了雨，落得快些、直些
  shed: [5, 2],
  drizzle: [4, 9],
  puddles: { night: true, list: [], lake: { top: 700, low: 812 }, slant: 0.14, floats: 0 },
  async resident(painter) {
    const boat = createBoat(cells.boat);
    const view = painter.addFoliage(await loadImage(boatUrl), boat.puppet, true);
    const glow = { at: boat.lamp, strength: 0 };
    return {
      calm: false,
      get mood() {
        return boat.mood;
      },
      get roof() {
        return boat.roof;
      },
      get glow() {
        glow.strength = 0.9 * boat.brightness;
        return glow;
      },
      step(seconds, { lamp, wide, floor }) {
        boat.step(seconds, wide ? [0, 0] : [ASIDE, floor - 140 - WATERLINE], lamp);
      },
      tap: boat.tap,
      draw: view.draw,
    };
  },
};

const { size, ...floats } = cells.afloat;
const afloat = (kind: "maple" | "reed") => ([0, 1, 2, 3] as const).map((i) => floats[`${kind}${i}`].slice(0, 4));
export const cast: Cast = {
  images: { left: mapleLeftUrl, right: mapleRightUrl, branch: mapleBranchUrl },
  small: mapleSmallUrl,
  data: each((name) => unpack(maple[name])),
  habit: { turn: 0.9, gravity: 290, drift: 1.5, flutter: 1.7, inward: 24, regrow: [180, 300], wind: 1, patter: 0 }, // 掉了的几分钟后才补上，看不出又长回来，开久了也不会秃
  narrow: { left: 1050, top: 60, width: 390 },
  avoidText: true,
  scene: ({ weather, scheme }) => (weather === "clear" ? (scheme === "light" ? sun : moon) : scheme === "light" ? lake : lamplight),
  afloat: afloatUrl,
  wet: (painter, image) =>
    createWet(painter, image, [
      { size, petals: afloat("maple"), blooms: afloat("maple").slice(1, 3), scale: 80 / 96, most: 34 },
      { size, petals: afloat("reed"), blooms: afloat("reed").slice(0, 2), scale: 34 / 102 },
    ]),
  beads: each((name) => maple[name].beads ?? []),
};
