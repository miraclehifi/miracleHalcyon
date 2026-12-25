// 水面：涟漪与水花，雨、融雪和点击共用。暖光附近的涟漪映出暖色（画在发光层）
import type { Stage } from "../types";
import { between, clamp, TAU } from "./kit";

interface Ripple {
  x: number;
  y: number;
  size: number;
  rings: number;
  age: number;
  life: number;
}
interface Bead {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  floor: number;
}
const MAX_RIPPLES = 90;
const MAX_BEADS = 160;
const GRAVITY = 900;
const FLAT = 0.25; // 涟漪压扁的程度

export function createWater() {
  const ripples: Ripple[] = [];
  const beads: Bead[] = [];
  const water = {
    ripple(x: number, y: number, size: number, rings = 1, age = 0) {
      if (ripples.length < MAX_RIPPLES) ripples.push({ x, y, size, rings, age, life: 0.7 + size * 0.018 });
    },
    splash(x: number, y: number, count: number, power: number, size = 1) {
      for (let i = 0; i < count && beads.length < MAX_BEADS; i++) {
        beads.push({ x, y: y - 1, vx: between(-0.6, 0.6) * power, vy: -between(0.45, 1) * power, size: between(0.6, 1.5) * size, floor: y });
      }
    },
    clear() {
      ripples.length = beads.length = 0;
    },
    frame({ lit, glow, light, color }: Stage, seconds: number, shown: number) {
      lit.strokeStyle = color("rain");
      glow.strokeStyle = color("lamp");
      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.age += seconds;
        if (ripple.age >= ripple.life) {
          ripples.splice(i, 1);
          continue;
        }
        const { x, y, size, rings, age, life } = ripple;
        const warmth = light.strength * clamp(1.15 - Math.hypot(x - light.x, y - light.y) / light.radius);
        for (let ring = 0; ring < rings; ring++) {
          const t = age / life - ring * 0.16;
          if (t <= 0) continue;
          const spread = size * (1 - (1 - t) ** 2.2) * (1 - ring * 0.12);
          const alpha = shown * (1 - age / life) ** 1.3;
          lit.lineWidth = glow.lineWidth = 0.5 + 0.8 * (1 - t);
          lit.globalAlpha = alpha * 0.9;
          lit.beginPath();
          lit.ellipse(x, y, spread, spread * FLAT, 0, 0, TAU);
          lit.stroke();
          if (!warmth) continue;
          glow.globalAlpha = alpha * warmth * 0.75;
          glow.beginPath();
          glow.ellipse(x, y, spread, spread * FLAT, 0, 0, TAU);
          glow.stroke();
        }
      }
      lit.globalAlpha = shown * 0.85;
      lit.fillStyle = color("rain");
      lit.beginPath();
      for (let i = beads.length - 1; i >= 0; i--) {
        const bead = beads[i];
        bead.vy += GRAVITY * seconds;
        bead.x += bead.vx * seconds;
        bead.y += bead.vy * seconds;
        if (bead.y > bead.floor) beads.splice(i, 1);
        else {
          lit.moveTo(bead.x + bead.size, bead.y);
          lit.arc(bead.x, bead.y, bead.size, 0, TAU);
        }
      }
      lit.fill();
      lit.globalAlpha = glow.globalAlpha = 1;
    },
  };
  return water;
}
export type Water = ReturnType<typeof createWater>;
