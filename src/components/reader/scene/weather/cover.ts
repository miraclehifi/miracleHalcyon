// 积雪：顶栏底线与底部各一层起伏的薄雪，慢慢变厚；雪后晴天偶尔滴下融雪
import type { Stage } from "../types";
import { between, clamp, type Element } from "./kit";
import type { Water } from "./water";

const HEADER_MAX = 6;
const GROUND_MAX = 26;
const MELT_SECONDS = 2.5;
const FIRST_LEVEL = 0.6; // 打开页面时已经积了一些

// 某处的积雪厚度（px）。level 0–1：少时只有几段，越多越连成片；seed 错开顶栏与底部的起伏
export function snowDepth(x: number, level: number, max: number, seed: number): number {
  const wave = 0.5 + 0.26 * Math.sin(x * 0.0087 + seed) + 0.17 * Math.sin(x * 0.021 + seed * 2.3) + 0.09 * Math.sin(x * 0.058 + seed * 4.1);
  return max * clamp(level * (0.45 + 0.55 * wave) - (1 - level) * 0.22 * (1 - wave));
}

export function createCover(water: Water): Element {
  let stage: Stage;
  let level = 0;
  let goal = 0;
  let pace = 1; // 每秒变化多少
  let drip = false;
  let nextDrip = 1.5;
  const drops: { x: number; y: number; vy: number; hang: number }[] = [];
  const paths = new Map<number, { key: string; body: Path2D; edge: Path2D }>();

  // 厚度没变就复用路径
  const shapeOf = (max: number, seed: number) => {
    const key = `${level.toFixed(3)}/${stage.width}`;
    const cached = paths.get(seed);
    if (cached?.key === key) return cached;
    const body = new Path2D();
    const edge = new Path2D();
    body.moveTo(0, 0);
    for (let x = 0; x <= stage.width + 8; x += 8) {
      const depth = snowDepth(x, level, max, seed);
      body.lineTo(x, -depth);
      edge[depth > 0.3 ? "lineTo" : "moveTo"](x, -depth);
    }
    body.lineTo(stage.width + 8, 0);
    const shape = { key, body, edge };
    paths.set(seed, shape);
    return shape;
  };
  const layer = (y: number, max: number, seed: number) => {
    const { lit, color } = stage;
    const { body, edge } = shapeOf(max, seed);
    lit.save();
    lit.translate(0, y);
    lit.fillStyle = color("snow", 0.95);
    lit.fill(body);
    // 错开的一层，叠出底部的阴影
    lit.clip(body);
    lit.translate(5, max * 0.42);
    lit.fillStyle = color("snow-edge", 0.3);
    lit.fill(body);
    lit.restore();
    lit.save();
    lit.translate(0, y);
    lit.lineWidth = 1;
    lit.lineJoin = "round";
    lit.strokeStyle = color("snow-edge", 0.75);
    lit.stroke(edge);
    lit.restore();
  };

  return {
    aim(next, recipe, snap) {
      stage = next;
      goal = recipe.cover?.level ?? 0;
      pace = level < goal ? goal / recipe.cover!.seconds : 1 / MELT_SECONDS;
      drip = Boolean(recipe.drip);
      if (snap) level = goal && recipe.cover!.seconds > 5 && !stage.reduced ? Math.max(FIRST_LEVEL, Math.min(level, goal)) : goal;
      if (snap || !drip) drops.length = 0;
    },
    frame(_, seconds, shown) {
      level = level < goal ? Math.min(goal, level + pace * seconds) : Math.max(goal, level - pace * seconds);
      const { lit, header, ground, width, color, branches } = stage;
      if (level > 0) {
        if (header !== null) layer(header, HEADER_MAX, 1.7);
        layer(ground, GROUND_MAX, 4.2);
      }

      if (!drip) return;
      nextDrip -= seconds;
      if (nextDrip < 0) {
        nextDrip = between(1.6, 4.2);
        const perches = branches?.perches() ?? [];
        const perch = perches[Math.floor(Math.random() * perches.length)];
        const x = Math.random() * width;
        if (perch && Math.random() < 0.7) drops.push({ x: perch.x, y: perch.y + 3, vy: 0, hang: 0 });
        else if (header !== null && snowDepth(x, level, HEADER_MAX, 1.7) > 1) drops.push({ x, y: header + 1, vy: 0, hang: 0 });
      }
      lit.fillStyle = color("rain");
      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i];
        // 先挂着慢慢变大，再落下
        drop.hang += seconds / 1.3;
        if (drop.hang > 1) drop.vy += 620 * seconds;
        drop.y += drop.vy * seconds;
        if (drop.y > ground - 8) {
          water.ripple(drop.x, ground - 8, 11, 2);
          water.splash(drop.x, ground - 8, 3, 70);
          drops.splice(i, 1);
          continue;
        }
        const radius = 2.3 * Math.min(1, drop.hang);
        const tail = radius * (1.7 + drop.vy * 0.006);
        lit.globalAlpha = shown * 0.95;
        lit.beginPath();
        lit.arc(drop.x, drop.y, radius, 0, Math.PI);
        lit.quadraticCurveTo(drop.x - radius * 0.7, drop.y - tail * 0.5, drop.x, drop.y - tail);
        lit.quadraticCurveTo(drop.x + radius * 0.7, drop.y - tail * 0.5, drop.x + radius, drop.y);
        lit.fill();
      }
      lit.globalAlpha = 1;
    },
  };
}
