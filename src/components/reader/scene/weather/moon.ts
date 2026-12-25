// 秋月：圆月带一圈水彩晕，月前横着一枝枫叶剪影；位置在右上方的空白处，不压文字
import type { Stage } from "../types";
import { MAPLE } from "./art";
import { clamp, clearance, createFade, type Element, offscreen, TAU } from "./kit";

const HALO = 3.4; // 晕的半径是月面的几倍
export interface Moon {
  x: number;
  y: number;
  radius: number;
  risen: boolean;
  shown: number;
}

// 尽量靠近右上方的理想位置，离文字不够远时往旁边让；手机上方没有空处，会落到文字下面
export function moonSpot({ width, height, ground, header, avoid, compact }: Pick<Stage, "width" | "height" | "ground" | "header" | "avoid" | "compact">, radius: number): { x: number; y: number } {
  const top = (header ?? 0) + radius * 1.35;
  const ideal = { x: width * (compact ? 0.5 : 0.79), y: Math.max(top, height * 0.235) };
  const room = radius * 1.6;
  let best = ideal;
  let lowest = Infinity;
  for (let i = 0; i <= 40; i++) {
    for (let j = 0; j <= 14; j++) {
      const x = radius * 1.4 + (i / 40) * (width - radius * 2.8);
      const y = top + (j / 14) * Math.max(0, ground - radius * 2.4 - top);
      const crowded = Math.max(0, room - Math.min(room, ...avoid.map((rect) => clearance(x, y, rect))));
      const cost = Math.hypot(x - ideal.x, y - ideal.y) + crowded * 30;
      if (cost < lowest) {
        lowest = cost;
        best = { x, y };
      }
    }
  }
  return best;
}

// 剪影的颜色：深褐，不用纯黑
export function silhouette(stage: Stage, context: CanvasRenderingContext2D, paint: () => void): void {
  context.fillStyle = context.strokeStyle = stage.color("branch");
  paint();
  context.fillStyle = context.strokeStyle = stage.color("ink-shadow", 0.3);
  paint();
}

// 以月面为单位圆
const TWIG = "M1.1 .55C.82 .3 .66-.06 .4-.26M1.05 .92C.7 .9 .42 .52 .1 .4C-.12 .32-.3 .4-.5 .34M.72 .12C.78-.02 .84-.08 .92-.12";
const TWIG_LEAVES = [
  [0.28, -0.36, -0.5, 0.44],
  [0.56, -0.22, 0.7, 0.34],
  [0.86, -0.18, 0.6, 0.36],
  [-0.62, 0.3, -1.4, 0.42],
  [-0.34, 0.16, -0.2, 0.38],
  [-0.4, 0.54, -2.4, 0.36],
  [0.34, 0.8, 2.7, 0.4],
];

export function createMoon(): Element & { moon: Moon } {
  const moon: Moon = { x: 0, y: 0, radius: 0, risen: false, shown: 0 };
  const fade = createFade();
  let image: HTMLCanvasElement | null = null;
  let drawnFor = "";

  const paint = (stage: Stage) => {
    const side = moon.radius * HALO * 2;
    return offscreen(side * 2, side * 2, (context) => {
      context.scale(moon.radius * 2, moon.radius * 2);
      context.translate(HALO, HALO);
      const puff = (x: number, y: number, size: number, token: string, alpha: number) => {
        const wash = context.createRadialGradient(x, y, 0, x, y, size);
        wash.addColorStop(0, stage.color(token, alpha));
        wash.addColorStop(0.3, stage.color(token, alpha * 0.72));
        wash.addColorStop(0.6, stage.color(token, alpha * 0.26));
        wash.addColorStop(1, stage.color(token, 0));
        context.fillStyle = wash;
        context.fillRect(-HALO, -HALO, HALO * 2, HALO * 2);
      };
      // 晕：几团错开的淡色，不是正圆
      puff(0, 0, HALO, "moon", 0.27);
      puff(-0.4, -0.27, 2.3, "moon", 0.12);
      puff(0.44, 0.34, 2.1, "moon-shade", 0.12);
      context.beginPath();
      context.arc(0, 0, 1, 0, TAU);
      context.fillStyle = stage.color("moon");
      context.fill();
      context.clip();
      // 月海：几团水渍，边上略深
      for (const [x, y, size, alpha] of [
        [-0.38, -0.26, 0.42, 0.55],
        [0.14, -0.48, 0.28, 0.36],
        [-0.14, 0.3, 0.34, 0.36],
        [0.48, 0.04, 0.32, 0.3],
        [0.34, 0.62, 0.45, 0.45],
        [-0.56, 0.4, 0.26, 0.26],
      ])
        puff(x, y, size, "moon-shade", alpha);
      context.strokeStyle = stage.color("moon-shade", 0.4);
      context.lineWidth = 0.09;
      context.stroke();
      if (stage.compact) return; // 手机没有树枝
      const [twig, leaf] = [new Path2D(TWIG), new Path2D(MAPLE)];
      context.lineCap = "round";
      context.lineWidth = 0.05;
      silhouette(stage, context, () => context.stroke(twig));
      for (const [x, y, angle, size] of TWIG_LEAVES) {
        context.save();
        context.translate(x, y);
        context.rotate(angle);
        context.scale(size, size);
        silhouette(stage, context, () => context.fill(leaf));
        context.restore();
      }
    });
  };

  return {
    moon,
    aim(_, recipe, snap) {
      moon.risen = Boolean(recipe.moon);
      fade.aim(moon.risen, snap);
    },
    frame(stage, seconds) {
      moon.shown = fade.step(seconds);
      if (!moon.shown) return;
      const size = `${stage.width}×${stage.height}`;
      if (size !== drawnFor) {
        drawnFor = size;
        moon.radius = stage.compact ? 22 : clamp(stage.width * 0.0365, 40, 60);
        Object.assign(moon, moonSpot(stage, moon.radius));
        image = paint(stage);
      }
      const side = moon.radius * HALO * 2;
      stage.glow.globalAlpha = moon.shown;
      stage.glow.drawImage(image!, moon.x - side / 2, moon.y - side / 2, side, side);
      stage.glow.globalAlpha = 1;
    },
  };
}
