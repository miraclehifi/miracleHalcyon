// 雪：大小、快慢、摇摆各不相同的小水彩团；点击时推开雪花，或震落一小把碎雪
import type { Stage } from "../types";
import { between, createFlock, type Element, offscreen, population, push, TAU } from "./kit";

const FLAKE = 32; // 小图边长
const DRAG = 1.5; // 被推开后多快停下

// 边缘不规则的小雪团
const paintFlake = (stage: Stage, wobble: number) =>
  offscreen(FLAKE, FLAKE, (context) => {
    const blob = (radius: number, phase: number) => {
      const path = new Path2D();
      for (let i = 0; i <= 24; i++) {
        const angle = (i / 24) * TAU;
        const reach = radius * (1 + 0.1 * Math.sin(angle * 2 + phase) + 0.07 * Math.sin(angle * 5 + phase * 2));
        path.lineTo(FLAKE / 2 + Math.cos(angle) * reach, FLAKE / 2 + Math.sin(angle) * reach);
      }
      return path;
    };
    context.lineJoin = "round";
    context.fillStyle = stage.color("snowflake", 0.16);
    context.fill(blob(14.5, wobble));
    context.fillStyle = stage.color("snowflake", 0.3);
    context.fill(blob(12, wobble + 1));
    context.fillStyle = stage.color("snowflake", 0.72);
    context.fill(blob(9.5, wobble));
    context.translate(-1.4, -1.6);
    context.fillStyle = stage.color("snow", 0.6);
    context.fill(blob(5.5, wobble + 2));
  });

export function createSnow() {
  let stage: Stage;
  let flakes: HTMLCanvasElement[] = [];
  let size = 0;
  let speed = 0;
  let time = Math.random() * 100;
  let shoving = false;
  const crumbs: { x: number; y: number; vx: number; vy: number; size: number; age: number }[] = [];

  const flock = createFlock((scattered) => {
    const near = Math.random() ** 1.8; // 远的多、近的少
    return {
      near,
      art: Math.floor(Math.random() * 3),
      x: between(-0.02, 1.02) * stage.width,
      y: scattered ? Math.random() * stage.ground : between(-60, -10),
      vx: 0,
      vy: 0,
      swing: between(6, 22),
      rate: between(0.35, 0.95),
      phase: Math.random() * TAU,
    };
  }, 0.6);

  return {
    aim(next: Stage, { snow }, snap) {
      stage = next;
      flakes = [0, 1.7, 3.9].map((wobble) => paintFlake(stage, wobble));
      const count = population(snow?.count ?? 0, stage);
      if (snow && (snap || !flock.motes.length)) ({ size, speed } = snow);
      if (snap) {
        flock.snap(count);
        crumbs.length = 0;
      } else flock.aim(count);
    },
    // 推开雪花
    shove(x: number, y: number) {
      push(flock.motes, x, y, 190, 430);
      shoving = true;
    },
    // 枝上震落的碎雪
    crumble(x: number, y: number) {
      for (let i = 0; i < 22; i++) {
        crumbs.push({ x: x + between(-26, 26), y: y + between(-10, 10), vx: between(-26, 26), vy: between(-30, 40), size: Math.random() ** 2 * 3.2 + 1.1, age: -Math.random() * 0.25 });
      }
    },
    frame(_, seconds, shown) {
      const { lit, ground, width } = stage;
      time += seconds;
      const breeze = Math.sin(time * 0.21) * 9 + Math.sin(time * 0.47) * 5;
      const slow = shoving ? Math.exp(-seconds * DRAG) : 1;
      flock.step(seconds, (flake) => {
        if (shoving) {
          flake.vx *= slow;
          flake.vy *= slow;
        }
        const depth = 0.45 + 0.75 * flake.near;
        flake.phase += flake.rate * seconds;
        flake.x += (breeze * depth + flake.vx) * seconds;
        flake.y += (speed * depth * (flake.leaving ? 2.2 : 1) + flake.vy) * seconds;
        if (flake.x < -30) flake.x += width + 60;
        else if (flake.x > width + 30) flake.x -= width + 60;
        const radius = size * (0.42 + 0.95 * flake.near);
        const wide = radius * (FLAKE / 19);
        lit.globalAlpha = shown * flake.shown * (0.5 + 0.5 * flake.near);
        lit.drawImage(flakes[flake.art], flake.x + Math.sin(flake.phase) * flake.swing - wide, flake.y - wide, wide * 2, wide * 2);
        return flake.y > ground + 4;
      });
      for (let i = crumbs.length - 1; i >= 0; i--) {
        const crumb = crumbs[i];
        crumb.age += seconds;
        if (crumb.age < 0) continue;
        crumb.vy += 190 * seconds;
        crumb.x += crumb.vx * seconds;
        crumb.y += crumb.vy * seconds;
        const left = 1 - crumb.age / 1.7;
        if (left <= 0 || crumb.y > ground) {
          crumbs.splice(i, 1);
          continue;
        }
        const wide = crumb.size * (FLAKE / 19);
        lit.globalAlpha = shown * Math.min(1, left * 2);
        lit.drawImage(flakes[i % 3], crumb.x - wide, crumb.y - wide, wide * 2, wide * 2);
      }
      lit.globalAlpha = 1;
    },
  } satisfies Element & Record<string, unknown>;
}
