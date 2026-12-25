// 雨：远、中、近三层，每层合并成一条路径；每层描三遍（整条、下七成、下四成），看起来由虚到实
import type { Stage } from "../types";
import { between, clamp, createFlock, type Element, population } from "./kit";
import type { RainStyle } from "./recipes";
import type { Water } from "./water";

// 远处更短、更细、更淡、更慢，落点也更靠上
const LAYERS = [
  { share: 0.45, pace: 0.7, length: 0.55, width: 0.6, alpha: 0.4, depth: 15 },
  { share: 0.8, pace: 0.85, length: 0.85, width: 0.85, alpha: 0.65, depth: 10 },
  { share: 1, pace: 1.08, length: 1.3, width: 1.25, alpha: 0.95, depth: 5 },
];
const GRAVITY_LEAN = 0.35; // 每根雨丝倾斜度的差异
const BLEND_SECONDS = 0.9; // 雨势从一种过渡到另一种

// 雷雨一阵大一阵小：0–1
export const surgeAt = (time: number): number => clamp(0.5 + 0.38 * Math.sin(time * 0.62) + 0.24 * Math.sin(time * 0.27 + 1.3) + 0.12 * Math.sin(time * 1.9));

export function createRain(water: Water): Element {
  let stage: Stage;
  let goal: RainStyle | null = null;
  const style: RainStyle = { count: 0, speed: 0, length: 0, width: 0, slant: 0, alpha: 0, surge: 0, splash: 0 };
  let time = Math.random() * 10;

  const drops = createFlock((scattered) => {
    const pick = Math.random();
    const layer = LAYERS.findIndex(({ share }) => pick < share);
    const floor = stage.ground - LAYERS[layer].depth * between(0.2, 1);
    const y = scattered ? between(-40, floor) : between(-120, -20);
    return { layer, floor, y, x: between(-0.02, 1.02) * stage.width - style.slant * (scattered ? 0 : floor * 0.5), size: between(0.65, 1.3), lean: 1 + between(-GRAVITY_LEAN, GRAVITY_LEAN) };
  });

  return {
    aim(next, { rain }, snap) {
      stage = next;
      if (rain && (snap || !drops.motes.length)) Object.assign(style, rain);
      goal = rain ?? null;
      const count = population(rain?.count ?? 0, stage);
      if (!snap) return drops.aim(count);
      drops.snap(count);
      if (rain && stage.reduced) for (let i = 0; i < 14; i++) water.ripple(Math.random() * stage.width, stage.ground - between(3, 12), between(6, 13), 1, between(0.1, 0.5));
    },
    frame(_, seconds, shown) {
      time += seconds;
      const force = 1 - style.surge * (1 - surgeAt(time));
      if (goal) {
        const pace = Math.min(1, seconds / BLEND_SECONDS);
        for (const key of Object.keys(goal) as (keyof RainStyle)[]) style[key] += (goal[key] - style[key]) * pace;
        if (seconds) drops.aim(population(goal.count * force, stage));
      }
      const { lit, ground, width, color } = stage;
      const speed = style.speed * (0.8 + 0.2 * force);
      drops.step(seconds, (drop) => {
        const fall = speed * LAYERS[drop.layer].pace * (0.85 + 0.15 * drop.size) * seconds;
        drop.y += fall;
        drop.x += fall * style.slant * drop.lean;
        if (drop.y < drop.floor || !seconds) return false;
        if (drop.x > 0 && drop.x < width && drop.floor <= ground) {
          if (Math.random() < style.splash) water.splash(drop.x, drop.floor, drop.layer + 1, 60 + 50 * drop.layer);
          if (Math.random() > style.splash * 0.7) water.ripple(drop.x, drop.floor, (4 + 4 * drop.layer) * between(0.7, 1.4));
        }
        return true;
      });

      if (!drops.motes.length) return;
      lit.strokeStyle = color("rain");
      lit.lineCap = "round";
      LAYERS.forEach(({ length, width: thickness, alpha }, layer) => {
        for (const part of [1, 0.7, 0.4]) {
          lit.beginPath();
          for (const drop of drops.motes) {
            if (drop.layer !== layer) continue;
            const reach = style.length * length * drop.size * part;
            lit.moveTo(drop.x, drop.y);
            lit.lineTo(drop.x - reach * style.slant * drop.lean, drop.y - reach);
          }
          lit.lineWidth = style.width * thickness;
          lit.globalAlpha = shown * style.alpha * alpha * 0.46;
          lit.stroke();
        }
      });
      lit.globalAlpha = 1;
    },
  };
}
