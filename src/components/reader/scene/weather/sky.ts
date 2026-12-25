// 夜空：星星、流星、远处的闪电，都画在发光层
import type { Stage } from "../types";
import { between, clamp, createFade, drawDot, ease, type Element, offscreen, population, softDot, TAU } from "./kit";

const TWINKLE = 0.45; // 闪烁的幅度
const GLINT = "M0-1C.08-.16 .16-.08 1 0C.16 .08 .08 .16 0 1C-.08 .16-.16 .08-1 0C-.16-.08-.08-.16 0-1Z"; // 四角星芒

export function createStars(): Element {
  const stars: { x: number; y: number; size: number; bright: boolean; alpha: number; phase: number; rate: number }[] = [];
  let count = 0;
  let halo: HTMLCanvasElement;
  let glint: HTMLCanvasElement;
  let time = 0;
  const fade = createFade();
  return {
    aim(stage, recipe, snap) {
      if (recipe.stars) {
        glint = offscreen(32, 32, (context) => {
          context.translate(16, 16);
          context.fillStyle = stage.color("star");
          context.beginPath();
          context.arc(0, 0, 4.5, 0, TAU);
          context.fill();
          context.scale(16, 16);
          context.fill(new Path2D(GLINT));
        });
        count = population(recipe.stars, { ...stage, reduced: false });
        halo = softDot(stage, "star");
        while (stars.length < count) {
          const bright = stars.length % 14 === 0; // 亮星很少，带一圈晕
          stars.push({
            x: Math.random(),
            y: Math.random() ** 1.5, // 越往上越密
            size: bright ? between(3, 3.8) : between(1.6, 2.9),
            bright,
            alpha: bright ? 1 : [0.4, 0.65, 0.95][stars.length % 3],
            phase: Math.random() * TAU,
            rate: between(0.5, 1.9),
          });
        }
      }
      fade.aim(Boolean(recipe.stars), snap);
    },
    frame({ glow, width, ground, header }, seconds) {
      const visible = fade.step(seconds);
      if (!visible) return;
      time += seconds;
      const top = (header ?? 0) + 8;
      const depth = (ground - top) * 0.86;
      for (let i = 0; i < Math.min(count, stars.length); i++) {
        const { x, y, size, bright, alpha, phase, rate } = stars[i];
        const shine = 1 - TWINKLE * (0.5 + 0.5 * Math.sin(time * rate + phase));
        const [sx, sy] = [x * width, top + y * depth];
        glow.globalAlpha = visible * alpha * shine * (1 - y * 0.4); // 接近地面处变暗
        drawDot(glow, glint, sx, sy, size * (0.85 + 0.15 * shine));
        if (!bright) continue;
        glow.globalAlpha *= 0.55;
        drawDot(glow, halo, sx, sy, 13);
      }
      glow.globalAlpha = 1;
    },
  };
}

const METEOR_SECONDS = 1.1;
export function createMeteors() {
  const meteors: { x: number; y: number; dx: number; dy: number; age: number }[] = [];
  return {
    // 划过点击处，朝近的一侧屏幕边缘落下
    launch({ width }: Stage, x: number, y: number) {
      const angle = between(0.42, 0.62);
      const reach = Math.min(620, width * 0.7);
      const dx = Math.cos(angle) * reach * (x < width / 2 ? -1 : 1);
      const dy = Math.sin(angle) * reach;
      meteors.push({ x: x - dx * 0.5, y: y - dy * 0.5, dx, dy, age: 0 });
    },
    frame({ glow, color }: Stage, seconds: number, shown: number) {
      for (let i = meteors.length - 1; i >= 0; i--) {
        const meteor = meteors[i];
        meteor.age += seconds / METEOR_SECONDS;
        const { x, y, dx, dy, age } = meteor;
        if (age >= 1) {
          meteors.splice(i, 1);
          continue;
        }
        const head = 1 - (1 - age) ** 1.7;
        const tail = Math.max(0, head - 0.42 * Math.sin(Math.PI * Math.min(1, age * 1.15)));
        const [hx, hy, tx, ty] = [x + dx * head, y + dy * head, x + dx * tail, y + dy * tail];
        const trail = glow.createLinearGradient(tx, ty, hx, hy);
        trail.addColorStop(0, color("star", 0));
        trail.addColorStop(0.7, color("star", 0.4));
        trail.addColorStop(1, color("star"));
        // 尾巴由细到粗的一条尖楔
        const length = Math.hypot(dx, dy);
        const [nx, ny] = [(-dy / length) * 1.3, (dx / length) * 1.3];
        glow.globalAlpha = shown * Math.min(1, (1 - age) * 2.6, age * 8);
        glow.fillStyle = trail;
        glow.beginPath();
        glow.moveTo(tx, ty);
        glow.lineTo(hx + nx, hy + ny);
        glow.arc(hx, hy, 1.3, 0, TAU);
        glow.lineTo(hx - nx, hy - ny);
        glow.fill();
        const spark = glow.createRadialGradient(hx, hy, 0, hx, hy, 11);
        spark.addColorStop(0, color("star", 0.8));
        spark.addColorStop(1, color("star", 0));
        glow.fillStyle = spark;
        glow.fillRect(hx - 11, hy - 11, 22, 22);
      }
      glow.globalAlpha = 1;
    },
  };
}

export const FLASH_PEAK = 0.35;
export const FLASH_GAP = 20;
const FLASH_SECONDS = 2.2;
// 一次闪电的亮度：渐亮、暗一下、再亮、慢慢暗下去；t 为开始后的秒数
export function flashAt(t: number): number {
  if (t <= 0 || t >= FLASH_SECONDS) return 0;
  const pulse = (from: number, peak: number, to: number) => (t < peak ? ease(clamp((t - from) / (peak - from))) : ease(clamp((to - t) / (to - peak))));
  return FLASH_PEAK * Math.max(0.6 * pulse(0, 0.22, 0.75), pulse(0.4, 0.75, FLASH_SECONDS));
}
export const firstFlash = (random = Math.random()) => 5 + random * 3;
export const nextFlash = (random = Math.random()) => FLASH_GAP + FLASH_SECONDS + random * 16;

export function createLightning(): Element {
  let on = false;
  let clock = 0; // 距下一次闪电的秒数，负数为已开始
  return {
    aim(_, { lightning }) {
      if (lightning && !on) clock = firstFlash();
      on = Boolean(lightning);
    },
    frame(stage, seconds, shown) {
      clock -= seconds;
      const flash = stage.reduced || (!on && clock > 0) ? 0 : flashAt(-clock) * shown;
      stage.flash = flash;
      if (on && -clock > FLASH_SECONDS) clock = nextFlash() - FLASH_SECONDS;
      if (!flash) return;
      // 只亮右上一角
      const { glow, width, color } = stage;
      const reach = clamp(width * 0.36, 260, 640);
      glow.save();
      glow.translate(width, 36);
      glow.scale(reach, reach * 0.83);
      const sky = glow.createRadialGradient(0, 0, 0, 0, 0, 1);
      sky.addColorStop(0, color("lightning", flash));
      sky.addColorStop(0.42, color("lightning", flash * 0.48));
      sky.addColorStop(1, color("lightning", 0));
      glow.fillStyle = sky;
      glow.fillRect(-1, -1, 2, 2);
      glow.restore();
    },
  };
}
