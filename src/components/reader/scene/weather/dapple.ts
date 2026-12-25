// 投在纸上的影子：花影、叶影、斜阳拉长的枫影、枝影。远近两层离屏画好并模糊，再错开慢慢晃动，留白处就是光斑
import type { Season } from "../../../../lib/reader/ambience";
import type { Stage } from "../types";
import { MAPLE } from "./art";
import { between, clearance, createFade, type Element, offscreen, TAU } from "./kit";

const SHRINK = 3; // 画布缩小倍数：放大后边缘更柔，也更省
const MARGIN = 45; // 晃动时不露边
const TEXT_GAP = 60; // 离文字这么近时逐渐变疏

// 三次方框模糊，近似高斯；只有不透明度有意义
function blur(context: CanvasRenderingContext2D, radius: number): void {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  let from = new Float32Array(width * height);
  let to = new Float32Array(width * height);
  for (let i = 0; i < from.length; i++) from[i] = image.data[i * 4 + 3];
  const span = radius * 2 + 1;
  const pass = (lines: number, line: number, length: number, step: number) => {
    for (let l = 0; l < lines; l++) {
      const start = l * line;
      const end = start + (length - 1) * step;
      let sum = from[start] * (radius + 1);
      for (let i = 1; i <= radius; i++) sum += from[start + i * step];
      for (let i = start; i <= end; i += step) {
        to[i] = sum / span;
        sum += from[Math.min(end, i + (radius + 1) * step)] - from[Math.max(start, i - radius * step)];
      }
    }
    [from, to] = [to, from];
  };
  for (let i = 0; i < 3; i++) {
    pass(height, width, width, 1);
    pass(width, 1, height, width);
  }
  for (let i = 0; i < from.length; i++) image.data[i * 4 + 3] = from[i];
  context.putImageData(image, 0, 0);
}

type Ink = CanvasRenderingContext2D;
const BLADE = "M-.5 0C-.32-.3 .12-.27 .5 0C.12 .27-.32 .3-.5 0Z";
const BLOSSOM = Array.from({ length: 5 }, (_, i) => {
  const turn = (x: number, y: number) => {
    const angle = (i / 5) * TAU;
    return `${(x * Math.cos(angle) - y * Math.sin(angle)).toFixed(3)} ${(x * Math.sin(angle) + y * Math.cos(angle)).toFixed(3)}`;
  };
  return `M0 0C${turn(0.1, -0.24)} ${turn(0.4, -0.26)} ${turn(0.5, 0)}C${turn(0.4, 0.26)} ${turn(0.1, 0.24)} 0 0Z`;
}).join("");

// 散落的影子：areas 为 [左, 上, 右, 下]，按屏宽与底部的比例；density 为每一万平方像素几片
interface Scatter {
  shape: string;
  size: number;
  density: number;
  areas: [number, number, number, number][];
  stretch: number;
  tilt: number;
}
const SCATTERS: Partial<Record<Season, Scatter>> = {
  spring: { shape: BLOSSOM, size: 62, density: 1.5, areas: [[-0.03, 0.14, 0.24, 0.9], [0.76, 0.14, 1.03, 0.9]], stretch: 1, tilt: 0 },
  summer: { shape: BLADE, size: 44, density: 8, areas: [[-0.03, 0.06, 0.3, 1], [0.7, 0.06, 1.03, 1], [0.3, 0.85, 0.7, 1], [0.3, 0.09, 0.7, 0.2]], stretch: 1, tilt: 0 },
  autumn: { shape: MAPLE, size: 68, density: 1.4, areas: [[-0.03, 0.46, 0.24, 0.98], [0.78, 0.44, 1.03, 0.98], [0.26, 0.91, 0.74, 1]], stretch: 1.75, tilt: 0.42 },
};
function scatter(ink: Ink, { width, ground, avoid }: Stage, { shape, size, density, areas, stretch, tilt }: Scatter): void {
  const path = new Path2D(shape);
  for (const [left, top, right, bottom] of areas) {
    const [w, h] = [(right - left) * width, (bottom - top) * ground];
    for (let i = (w * h * density) / 10000; i > 0; i--) {
      const x = left * width + Math.random() * w;
      const y = top * ground + Math.random() * h;
      const room = Math.min(...avoid.map((rect) => clearance(x, y, rect)));
      if (room < size * 0.4 || Math.random() * TEXT_GAP > room) continue;
      const scale = size * between(0.75, 1.2);
      ink.save();
      ink.translate(x, y);
      ink.rotate(tilt);
      ink.scale(stretch, 1);
      ink.rotate(Math.random() * TAU);
      ink.scale(scale, scale);
      ink.fill(path);
      ink.restore();
    }
  }
}

// 一根带分叉的枯枝
function bough(ink: Ink, x: number, y: number, angle: number, length: number, thickness: number, depth = 0): void {
  const steps = 9;
  let turn = between(-0.05, 0.05);
  for (let i = 0; i < steps; i++) {
    ink.lineWidth = thickness * (1 - (i / steps) * 0.75);
    ink.beginPath();
    ink.moveTo(x, y);
    x += (Math.cos(angle) * length) / steps;
    y += (Math.sin(angle) * length) / steps;
    ink.lineTo(x, y);
    ink.stroke();
    turn += between(-0.05, 0.05);
    angle += turn;
    if (depth < 2 && i > 0 && Math.random() < 0.55) {
      bough(ink, x, y, angle + between(0.45, 0.9) * (i % 2 ? 1 : -1), length * between(0.35, 0.55), ink.lineWidth * 0.6, depth + 1);
    }
  }
}
function twigs(ink: Ink, { width, ground }: Stage): void {
  for (const mirrored of [false, true]) {
    ink.save();
    if (mirrored) ink.transform(-1, 0, 0, 1, width, 0);
    ink.transform(1.2, 0.26, 0, 0.95, 0, 0);
    for (const [y, angle] of [
      [0.2, 0.12],
      [0.55, -0.1],
      [0.88, -0.4],
    ])
      bough(ink, -30, y * ground, angle + between(-0.1, 0.1), width * 0.26, 11);
    ink.restore();
  }
}

interface Sheets {
  near: HTMLCanvasElement;
  far: HTMLCanvasElement;
  season: Season;
  depth: number;
  fade: ReturnType<typeof createFade>;
}

export function createDapple(): Element {
  let layers: Sheets[] = []; // 换季时上一季的影子还在淡出
  let size = "";
  let time = Math.random() * 50;

  const build = (stage: Stage, depth: number): Sheets => {
    const { width, height, look } = stage;
    const pattern = SCATTERS[look.season];
    size = `${width}×${height}`;
    const sheet = (softness: number) =>
      offscreen((width + MARGIN * 2) / SHRINK, (height + MARGIN * 2) / SHRINK, (ink) => {
        ink.scale(1 / SHRINK, 1 / SHRINK);
        ink.translate(MARGIN, MARGIN);
        ink.lineCap = "round";
        if (pattern) scatter(ink, stage, pattern);
        else twigs(ink, stage);
        blur(ink, softness);
        ink.globalCompositeOperation = "source-in";
        ink.fillStyle = stage.color("shade");
        ink.fillRect(-MARGIN, -MARGIN, width + MARGIN * 2, height + MARGIN * 2);
      });
    return { near: sheet(1), far: sheet(2), season: look.season, depth, fade: createFade() };
  };

  return {
    aim(stage, { dapple }, snap) {
      const { season } = stage.look;
      if (dapple && !layers.some((layer) => layer.season === season)) layers.push(build(stage, dapple));
      for (const layer of layers) layer.fade.aim(Boolean(dapple) && layer.season === season, snap);
    },
    frame(stage, seconds) {
      const { lit, width, height } = stage;
      if (layers.length && size !== `${width}×${height}`) {
        // 改了窗口大小：只留当前季节，重画一张
        const { depth, fade } = layers.at(-1)!;
        layers = [{ ...build(stage, depth), fade }];
      }
      time += seconds;
      const breath = 0.65 + 0.35 * Math.sin(time * 0.19); // 微风时强时弱
      const lay = (image: HTMLCanvasElement, alpha: number, pace: number, reach: number) => {
        const t = time * pace;
        lit.save();
        lit.translate(width / 2 + Math.sin(t + pace) * reach * breath, Math.cos(t * 0.71) * reach * 0.55 * breath);
        lit.rotate(Math.sin(t * 0.63 + 1) * 0.008 * breath);
        lit.globalAlpha = alpha;
        lit.drawImage(image, -width / 2 - MARGIN, -MARGIN, image.width * SHRINK, image.height * SHRINK);
        lit.restore();
      };
      layers = layers.filter(({ near, far, depth, fade }) => {
        const visible = fade.step(seconds);
        lay(far, visible * depth, 0.55, 9);
        lay(near, visible * depth * 0.85, 0.85, 15);
        return visible > 0 || !seconds;
      });
    },
  };
}
