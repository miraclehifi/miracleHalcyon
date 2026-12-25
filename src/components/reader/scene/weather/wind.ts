// 秋风：阵风吹来时画几道极细的风线，压弯枝条；叶子的横飞在 flutter.ts 里读 air
import type { Rect, Stage } from "../types";
import { between, clamp, ease, type Element } from "./kit";

const GUST_SECONDS = 3.2;
export interface Air {
  wind: number; // -1–1，向右为正
}

// 一次阵风的力度：来得快、去得慢
export const gustAt = (t: number): number => (t <= 0 || t >= 1 ? 0 : t < 0.28 ? ease(t / 0.28) : ease((1 - t) / 0.72));

interface Line {
  x: number;
  y: number;
  toward: number;
  path: Path2D;
  length: number;
  dash: number;
  speed: number;
  gone: number; // 已走过的长度
}
// 从原点向右的一道长弧，末尾打一个卷；四个数一组为三次贝塞尔的控制点
function streak(reach: number): Pick<Line, "path" | "length"> {
  const curl = between(14, 21);
  const curve = [0, 0, 0.3, -22, 0.55, 16, 0.8, -6, 1, -24, 0.99, -24 - curl, 0.9, -20 - curl, 0.85, -16 - curl, 0.86, -8 - curl * 0.5, 0.92, -11 - curl * 0.45];
  const path = new Path2D();
  path.moveTo(0, 0);
  let length = 0;
  let [px, py] = [0, 0];
  for (let i = 0; i + 7 < curve.length; i += 6) {
    const at = (axis: number, t: number) => (1 - t) ** 3 * curve[i + axis] + 3 * (1 - t) ** 2 * t * curve[i + 2 + axis] + 3 * (1 - t) * t * t * curve[i + 4 + axis] + t ** 3 * curve[i + 6 + axis];
    for (let step = 1; step <= 20; step++) {
      const [x, y] = [at(0, step / 20) * reach, at(1, step / 20)];
      path.lineTo(x, y);
      length += Math.hypot(x - px, y - py);
      [px, py] = [x, y];
    }
  }
  return { path, length };
}
// 风线整条都不碰文字
export const fits = (avoid: Rect[], x0: number, x1: number, y: number): boolean =>
  avoid.every(({ left, top, right, bottom }) => Math.max(x0, x1) < left - 12 || Math.min(x0, x1) > right + 12 || y + 24 < top || y - 58 > bottom);

export function createWind(air: Air) {
  let stage: Stage;
  let blowing = false;
  let toward = 1;
  let gust = 1; // 0–1 进行中，≥ 1 为歇着
  let rest = 1.2;
  let time = 0;
  const lines: Line[] = [];

  const draw = (x: number, y: number, reach: number, delay: number, still = false) => {
    const { path, length } = streak(reach);
    const dash = length * 0.8;
    lines.push({ x, y, toward, path, length, dash, speed: length / between(1, 1.4), gone: still ? length * 0.95 : -delay * 400 });
  };
  // 点击时从点击处附近经过，平时随处吹过；放不下的就不画
  const start = (x: number | null, y: number, still = false) => {
    gust = still ? 1 : 0;
    const count = stage.compact ? 2 : 5;
    for (let tries = 0, drawn = 0; tries < 60 && drawn < count; tries++) {
      const reach = between(170, stage.compact ? 240 : 400);
      const from = x === null ? between(-0.05, 1.05) * stage.width : x - reach * toward * between(0, 0.9);
      const level = x === null ? between(0.16, 0.95) * stage.ground : y + between(-70, 70);
      if (!fits(stage.avoid, from, from + reach * toward, level) || level > stage.ground - 14) continue;
      if (lines.some((line) => Math.abs(line.y - level) < 24 && Math.abs(line.x - from) < 320)) continue;
      draw(from, level, reach, drawn++ * between(0.2, 0.5), still);
    }
  };

  return {
    aim(next: Stage, { wind }, snap) {
      stage = next;
      blowing = Boolean(wind);
      if (!snap) return;
      lines.length = 0;
      gust = 1;
      if (blowing && stage.reduced) start(null, 0, true);
    },
    puff(x: number, y: number) {
      toward = x < stage.width / 2 ? 1 : -1;
      start(x, y);
    },
    frame(_, seconds, shown) {
      const { lit, branches, color } = stage;
      time += seconds;
      if (gust < 1) gust += seconds / GUST_SECONDS;
      else if (blowing && seconds) {
        rest -= seconds;
        if (rest < 0) {
          rest = between(3.5, 7);
          start(null, 0);
        }
      }
      // 没有阵风时也有一点微风；离开这种天气后归零
      const breeze = blowing && seconds ? 0.07 + 0.05 * Math.sin(time * 0.9) : 0;
      const wind = clamp(gustAt(gust) + breeze) * toward * shown;
      if (wind || air.wind) branches?.blow(wind);
      air.wind = wind;

      lit.lineCap = "round";
      lit.strokeStyle = color("gust");
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i];
        line.gone += line.speed * seconds;
        const { x, y, path, length, dash, gone } = line;
        if (gone > length + dash) {
          lines.splice(i, 1);
          continue;
        }
        if (gone <= 0) continue;
        lit.save();
        lit.translate(x, y);
        lit.scale(line.toward, 1);
        // 三段叠起来，两头细、中间实
        for (const [share, width, alpha] of [
          [1, 0.6, 0.45],
          [0.86, 0.95, 0.45],
          [0.66, 1.3, 0.45],
        ]) {
          lit.setLineDash([dash * share, length * 3]);
          lit.lineDashOffset = dash * (0.5 + share / 2) - gone;
          lit.lineWidth = width;
          lit.globalAlpha = shown * alpha;
          lit.stroke(path);
        }
        lit.restore();
      }
    },
  } satisfies Element & Record<string, unknown>;
}
