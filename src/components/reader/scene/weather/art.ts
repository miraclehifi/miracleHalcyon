// 花瓣与落叶的水彩小图：两层错开的半透明平涂 + 同色更深的薄边；背面更淡，剪影用于月前飘过
import type { Season } from "../../../../lib/reader/ambience";
import type { Stage } from "../types";
import { offscreen } from "./kit";
import { silhouette } from "./moon";

export interface Art {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  dark: HTMLCanvasElement;
}
const BOX = 72; // 小图边长；图形长约 54
const SCALE = 54;

// 图形以中心为原点、长度为 1，柄在下
const PETAL = "M0 .48C-.2 .36-.36 .1-.32-.16C-.29-.36-.16-.47-.07-.48L0-.37L.09-.49C.2-.45 .31-.32 .32-.12C.34 .14 .18 .37 0 .48Z";
const OVAL = "M0 .4C-.2 .32-.29 .12-.26-.08C-.23-.27-.1-.4 .02-.5C.12-.38 .25-.24 .27-.05C.29 .14 .18 .32 0 .4Z";
const OVAL_VEINS = "M0 .5Q.02 .1 .01-.4M.01 .2L-.15 .08M.01 .2L.16 .1M.015 0L-.16-.14M.015 0L.17-.12M.01-.18L-.09-.28M.01-.18L.1-.27";
export const MAPLE =
  "M0 .3C-.07 .27-.15 .33-.27 .31Q-.23 .24-.24 .19Q-.36 .17-.49 .04Q-.4 .01-.37-.04Q-.42-.13-.43-.25Q-.32-.23-.26-.19Q-.2-.13-.13-.11Q-.17-.23-.15-.33Q-.09-.31-.07-.32Q-.04-.42 .01-.5Q.05-.41 .08-.32Q.11-.31 .16-.32Q.17-.22 .13-.11Q.21-.13 .26-.19Q.33-.23 .43-.24Q.41-.13 .37-.04Q.4 .01 .49 .05Q.36 .18 .24 .2Q.23 .25 .26 .32Q.14 .33 0 .3Z";
const MAPLE_VEINS = "M0 .5Q.015 .4 0 .3L.005-.38M0 .28L-.34-.17M0 .28L.34-.16M0 .29L-.36 .06M0 .29L.36 .07";

const paint = (stage: Stage, shape: string, veins: string, tones: [string, string], strength: number) =>
  offscreen(BOX, BOX, (context) => {
    const body = new Path2D(shape);
    context.translate(BOX / 2, BOX / 2);
    context.scale(SCALE, SCALE);
    context.lineJoin = context.lineCap = "round";
    context.fillStyle = stage.color(tones[0], 0.72 * strength);
    context.fill(body);
    // 第二层略小、偏一点，叠出深浅
    context.save();
    context.clip(body);
    context.translate(0.05, 0.1);
    context.scale(0.88, 0.88);
    context.fillStyle = stage.color(tones[1], 0.6 * strength);
    context.fill(body);
    const pool = context.createRadialGradient(-0.02, 0.32, 0, -0.02, 0.32, 0.55); // 颜料积在柄端
    pool.addColorStop(0, stage.color("leaf-vein", 0.42 * strength));
    pool.addColorStop(1, stage.color("leaf-vein", 0));
    context.fillStyle = pool;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
    context.strokeStyle = stage.color("leaf-vein", 0.62 * strength);
    context.lineWidth = 0.026;
    context.stroke(body);
    context.strokeStyle = stage.color("leaf-vein", 0.5 * strength);
    context.lineWidth = 0.02;
    context.stroke(new Path2D(veins));
  });
const shadow = (stage: Stage, shape: string) =>
  offscreen(BOX, BOX, (context) => {
    context.translate(BOX / 2, BOX / 2);
    context.scale(SCALE, SCALE);
    const body = new Path2D(shape);
    silhouette(stage, context, () => context.fill(body));
  });

const KINDS: Record<"petal" | "leaf", { shape: string; veins: string; tones: [string, string] }[]> = {
  petal: [
    { shape: PETAL, veins: "", tones: ["leaf", "leaf-lime"] },
    { shape: PETAL, veins: "", tones: ["leaf-lime", "leaf"] },
  ],
  leaf: [
    { shape: MAPLE, veins: MAPLE_VEINS, tones: ["leaf", "leaf-mint"] },
    { shape: OVAL, veins: OVAL_VEINS, tones: ["leaf-lime", "leaf-mint"] },
    { shape: OVAL, veins: OVAL_VEINS, tones: ["leaf-mint", "leaf"] },
    { shape: MAPLE, veins: MAPLE_VEINS, tones: ["leaf-mint", "leaf-lime"] },
  ],
};
export const createArts = (stage: Stage, season: Season): Art[] =>
  KINDS[season === "spring" ? "petal" : "leaf"].map(({ shape, veins, tones }) => ({
    front: paint(stage, shape, veins, tones, 1),
    back: paint(stage, shape, veins, tones, 0.66),
    dark: shadow(stage, shape),
  }));

// flip 为翻面程度 -1–1（负为背面），size 为图形长度
export function drawArt(context: CanvasRenderingContext2D, image: HTMLCanvasElement, x: number, y: number, angle: number, flip: number, size: number): void {
  const side = (size * BOX) / SCALE;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(1, Math.sign(flip || 1) * Math.max(0.16, Math.abs(flip)));
  context.drawImage(image, -side / 2, -side / 2, side, side);
  context.restore();
}
