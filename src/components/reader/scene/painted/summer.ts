// 夏季的清单（season-scenes.md"插画版"）：三块枝叶，四种天气与昼夜各自的色调、天气和居民
import flashUrl from "../../../../assets/season/summer/flash.webp?url";
import kittenUrl from "../../../../assets/season/summer/kitten.webp?url";
import tailUrl from "../../../../assets/season/summer/kitten-tail.webp?url";
import branchUrl from "../../../../assets/season/summer/foliage-branch.webp?url";
import leftUrl from "../../../../assets/season/summer/foliage-left.webp?url";
import rightUrl from "../../../../assets/season/summer/foliage-right.webp?url";
import fireflyUrl from "../../../../assets/season/summer/shadow-firefly.webp?url";
import thunderUrl from "../../../../assets/season/summer/shadow-thunder.webp?url";
import { FLASH_PEAK } from "../weather/sky";
import { createFireflies, createFlyLight } from "./fireflies";
import { LEAFY, type FoliageData } from "./foliage";
import packed from "./foliage-data.json";
import { createKitten, type Point } from "./kitten-rig";
import type { Cast, PartName, Scene } from "./live";
import { smooth } from "./motion";
import { loadImage } from "./painter";
import { createPuppet } from "./puppet";
import { createShadow } from "./shadow";
import { createSilhouette, createStorm, STORM, THUNDER } from "./storm";
import { createTail, TAIL_SEAT } from "./tail";
import { SUMMER_NIGHT, SUMMER_RAIN } from "./tone";

const CAT_AT = { x: 1216, y: 228, size: 202 / 1224 }; // 小猫在稿中的位置
const SEAT: Point = [1316, 296];

// 夏季导出的数据是紧凑写法：一块一张图、枝干整块放，叶子不旋转
export interface LeafData {
  size: number[];
  scale: number;
  wood: number[]; // 枝干图左上角在稿中的位置
  limbs: number[][][];
  twigs: { p: number[][]; on: number[]; front: number }[];
  leaves: number[][]; // 见 references/season-paint/summer/atlas.mjs
  extras: number[][];
}
export function unpack({ size, scale, wood, limbs, twigs, leaves }: LeafData): FoliageData {
  const from = [0, 0, ...wood, scale];
  return {
    size,
    limbs,
    limbWood: limbs.map(() => from),
    twigs: twigs.map((twig) => ({ ...twig, half: 6, wood: from })),
    tops: leaves.map(([ax, ay, w, h, x, y, px, py, dir, twig, u, front]) => ({ at: [ax, ay, w, h, x + w / scale / 2, y + h / scale / 2, 0, 1 / scale], root: [px, py], dir, twig, u, front })),
  };
}

const data = packed as unknown as Record<PartName, LeafData>;

const shade: Scene = {
  async resident(painter, { branch, view }) {
    const drawKitten = painter.addKitten(await loadImage(kittenUrl));
    const kitten = createKitten();
    const { size, scale, extras } = data.branch;
    // 枝上的影子、盖住后腿的那段枝条，都跟着枝条动
    const [shadow, limb] = extras.map(([x, y, w, h, left, top]) => ({ uv: [x / size[0], y / size[1], (x + w) / size[0], (y + h) / size[1]], left, top, right: left + w / scale, bottom: top + h / scale }));
    const toCat = ([x, y]: Point): Point => [(x - CAT_AT.x) / CAT_AT.size, (y - CAT_AT.y) / CAT_AT.size];
    return {
      get calm() {
        return kitten.calm;
      },
      get mood() {
        return kitten.mood;
      },
      step(seconds, { pointer, touch }) {
        kitten.sway(branch.carry(0, SEAT).speed);
        kitten.update(seconds, pointer && toCat(pointer), touch);
        kitten.deform();
      },
      tap(point) {
        kitten.wake(toCat(point));
      },
      draw(place) {
        const seat = branch.carry(0, SEAT);
        const [c, s] = [Math.cos(seat.angle), Math.sin(seat.angle)];
        const move = (x: number, y: number) => [seat.x + (x - SEAT[0]) * c - (y - SEAT[1]) * s, seat.y + (x - SEAT[0]) * s + (y - SEAT[1]) * c];
        const lay = ({ uv, left, top, right, bottom }: typeof shadow) => view.sprite(place, { uv, corners: [...move(left, top), ...move(left, bottom), ...move(right, top), ...move(right, bottom)] });
        const [x, y] = move(CAT_AT.x, CAT_AT.y);
        lay(shadow);
        drawKitten(kitten, place, { x, y, angle: seat.angle }, CAT_AT.size);
        lay(limb);
      },
    };
  },
};

const PERCH = 289; // 小影子的脚在稿中的高度

const firefly: Scene = {
  tone: SUMMER_NIGHT,
  full: true,
  async resident(painter, { branch }) {
    const swarm = createFireflies();
    const glow = createFlyLight(painter.bench);
    const shadow = createShadow("firefly", [1290, 1394]);
    const view = painter.addFoliage(await loadImage(fireflyUrl), shadow.puppet, true);
    let lead: Point | null = null; // 它跟着的那只
    return {
      calm: false,
      get mood() {
        return shadow.mood;
      },
      step(seconds, { lamp }) {
        shadow.step(seconds, branch.carry(0, [shadow.x, PERCH]), { lamp, look: lead, chase: lead });
      },
      tap: shadow.startle,
      draw: view.draw,
      sky: {
        step(seconds, around, { right }) {
          swarm.step(seconds, around, right);
          const [{ x, y }] = swarm.flies;
          lead = [(x - right.x) / right.scale, (y - right.y) / right.scale];
        },
        front: ({ ratio }, alpha) => glow(swarm.flies, ratio, alpha),
        tap: swarm.tap,
      },
    };
  },
};

const storm: Scene = {
  tone: SUMMER_RAIN,
  full: true,
  shake: 0.16,
  async resident(painter, { branch }) {
    const rain = createStorm(painter.bench, STORM);
    const tail = createTail();
    const view = painter.addFoliage(await loadImage(tailUrl), tail.puppet, true);
    return {
      calm: false,
      get mood() {
        return tail.mood;
      },
      step(seconds, { pointer }) {
        tail.step(seconds, branch.carry(0, TAIL_SEAT), pointer);
      },
      tap: tail.tap,
      draw: view.draw,
      sky: {
        step: (seconds, around, { right }) => rain.step(seconds, around, right),
        front: rain.front,
        tap: rain.tap,
      },
    };
  },
};

const FLASH_AT: Point = [1330, 300]; // 闪电亮在稿中的哪里

const thunder: Scene = {
  tone: SUMMER_NIGHT,
  full: true,
  shake: 0.3,
  async resident(painter, { branch }) {
    const rain = createStorm(painter.bench, THUNDER);
    const shadow = createShadow("thunder", [1370, 1370]);
    const [body, cloud] = await Promise.all([loadImage(thunderUrl), loadImage(flashUrl)]);
    const view = painter.addFoliage(body, shadow.puppet, true);
    const sheet = createPuppet([720, 410], [{ from: [0, 0, 720, 410], art: [0, 0, 1440, 819], cols: 1, rows: 1 }]);
    sheet.pose(0, (x, y) => [x, y]);
    const lit = painter.addFoliage(cloud, sheet, true); // 被照亮的云
    const silhouette = createSilhouette(painter.bench);
    return {
      calm: false,
      get mood() {
        return shadow.mood;
      },
      step(seconds, { lamp }) {
        shadow.step(seconds, branch.carry(0, [shadow.x, PERCH]), { lamp, look: null, glow: smooth(0.02, 0.16, rain.flash) });
      },
      tap: shadow.startle,
      draw(place, alpha) {
        const { x, y, scale } = place;
        if (rain.flash)
          silhouette({ x: x + FLASH_AT[0] * scale, y: y + FLASH_AT[1] * scale, radius: 520 * scale }, (rain.flash / FLASH_PEAK) * 0.62 * alpha, () => {
            painter.fade(rain.flash * alpha);
            lit.draw(place);
            painter.fade(alpha);
          });
        view.draw(place);
      },
      sky: {
        step(seconds, around, { right: { x, y, scale } }) {
          rain.step(seconds, around, { x: x + FLASH_AT[0] * scale, y: y + FLASH_AT[1] * scale, scale });
        },
        front: rain.front,
        tap: rain.tap,
      },
    };
  },
};

export const cast: Cast = {
  images: { left: leftUrl, right: rightUrl, branch: branchUrl },
  data: { left: unpack(data.left), right: unpack(data.right), branch: unpack(data.branch) },
  habit: LEAFY,
  narrow: { left: 1050, top: 80, width: 390 },
  scene: ({ weather, scheme }) => (weather === "clear" ? (scheme === "light" ? shade : firefly) : scheme === "light" ? storm : thunder),
};
