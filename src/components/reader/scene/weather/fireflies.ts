// 萤火虫：一明一灭、慢慢地飞；点击时散开，过几秒再聚回
import type { Stage } from "../types";
import { between, clamp, createFade, drawDot, ease, type Element, population, push, softDot, TAU } from "./kit";

const HOMING = 0.9; // 聚回的快慢
const DRAG = 1.5;

export function createFireflies() {
  let stage: Stage;
  let halo: HTMLCanvasElement;
  let time = 0;
  let drawnFor = "";
  // x、y 为当前位置；wx、wy 为自己飞行的轨迹中心；ox、oy 为被惊散后的偏移
  let flies: { x: number; y: number; wx: number; wy: number; ox: number; oy: number; vx: number; vy: number; reach: number; rate: number; phase: number; blink: number; size: number }[] = [];
  const fade = createFade();

  const release = (count: number) => {
    drawnFor = `${stage.width}×${stage.height}`;
    const inText = (x: number, y: number) => stage.avoid.some(({ left, top, right, bottom }) => x > left - 30 && x < right + 30 && y > top - 30 && y < bottom + 30);
    flies = Array.from({ length: count }, () => {
      let wx = 0;
      let wy = 0;
      for (let tries = 0; tries < 12; tries++) {
        wx = between(0.03, 0.97) * stage.width;
        wy = stage.ground * between(0.2, 0.95) ** 0.7; // 靠下的多
        if (!inText(wx, wy)) break;
      }
      return { x: wx, y: wy, wx, wy, ox: 0, oy: 0, vx: 0, vy: 0, reach: between(26, 70), rate: between(0.14, 0.32), phase: Math.random() * 100, blink: between(3.2, 6.5), size: between(0.75, 1.25) };
    });
  };

  return {
    aim(next: Stage, { fireflies }, snap) {
      stage = next;
      if (fireflies) {
        halo = softDot(stage, "firefly", 0.1);
        release(population(fireflies, stage));
      }
      fade.aim(Boolean(fireflies), snap);
    },
    scatter: (x: number, y: number) => push(flies, x, y, 420, 520),
    frame(_, seconds, shown) {
      const visible = fade.step(seconds) * shown;
      if (!visible) return;
      if (drawnFor !== `${stage.width}×${stage.height}`) release(flies.length);
      time += seconds;
      const { glow, color } = stage;
      const drag = Math.exp(-seconds * DRAG);
      glow.fillStyle = color("firefly");
      for (const fly of flies) {
        fly.vx = (fly.vx - fly.ox * HOMING * seconds) * drag;
        fly.vy = (fly.vy - fly.oy * HOMING * seconds) * drag;
        fly.ox += fly.vx * seconds;
        fly.oy += fly.vy * seconds;
        const t = time * fly.rate + fly.phase;
        fly.x = fly.wx + fly.ox + (Math.sin(t * 2.1) + 0.6 * Math.sin(t * 3.7 + 1)) * fly.reach;
        fly.y = fly.wy + fly.oy + (Math.cos(t * 1.7) + 0.5 * Math.sin(t * 4.3 + 2)) * fly.reach * 0.55;
        // 亮得快、暗得慢，灭着的时间约占四成；受惊时保持微亮
        const beat = ((time + fly.phase * 7) / fly.blink) % 1;
        const lit = beat < 0.16 ? ease(beat / 0.16) : ease(clamp((0.62 - beat) / 0.46));
        const bright = Math.max(lit, 0.1, Math.min(0.7, Math.hypot(fly.vx, fly.vy) / 160));
        glow.globalAlpha = visible * bright * 0.85;
        drawDot(glow, halo, fly.x, fly.y, 23 * fly.size * (0.6 + 0.4 * bright));
        glow.globalAlpha = visible * Math.min(1, bright * 1.2);
        glow.beginPath();
        glow.arc(fly.x, fly.y, 1.7 * fly.size, 0, TAU);
        glow.fill();
      }
      glow.globalAlpha = 1;
    },
  } satisfies Element & Record<string, unknown>;
}
