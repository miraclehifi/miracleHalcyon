// 底部：春雨里浮着的花瓣、秋雨里湿漉漉的积叶（映一点暖光）
import type { Stage } from "../types";
import { type Art, createArts, drawArt } from "./art";
import { between, clamp, createFade, type Element, population, TAU } from "./kit";
import type { Recipe } from "./recipes";
import type { Water } from "./water";

interface Item {
  kind: number;
  at: number; // 占屏宽的比例
  up: number; // 离底部多高
  angle: number;
  flat: number;
  size: number;
  phase: number;
  hop: number; // 掀起的高度
  speed: number;
  turn: number;
}

export function createLitter(water: Water) {
  let stage: Stage;
  let kind: Recipe["litter"];
  let arts: Art[] = [];
  let items: Item[] = [];
  let season = "";
  let time = 0;
  const fade = createFade();

  const scatter = () => {
    const pile = kind === "pile";
    const count = population(pile ? 30 : 10, { ...stage, reduced: false });
    items = Array.from({ length: count }, () => {
      const edge = Math.random() ** 1.3 * 0.46 + 0.01; // 积叶多在两侧
      const at = pile ? (Math.random() < 0.5 ? edge : 1 - edge) : between(0.02, 0.98);
      return {
        kind: Math.floor(Math.random() * arts.length),
        at,
        up: pile ? between(3, 10) : between(4, 11),
        angle: Math.random() * TAU,
        flat: between(0.45, 0.8) * (Math.random() < 0.4 ? -1 : 1),
        size: pile ? between(21, 30) : between(9, 14),
        phase: Math.random() * TAU,
        hop: 0,
        speed: 0,
        turn: 0,
      };
    }).sort((a, b) => b.up - a.up);
  };

  return {
    aim(next: Stage, { litter }, snap) {
      stage = next;
      if (litter && (litter !== kind || !items.length)) {
        kind = litter;
        arts = createArts(stage, stage.look.season);
        scatter();
      } else if (season === stage.look.season) arts = createArts(stage, stage.look.season);
      season = stage.look.season;
      fade.aim(Boolean(litter), snap);
    },
    // 掀动附近的积叶
    stir(x: number) {
      for (const item of items) {
        const distance = Math.abs(item.at * stage.width - x);
        if (distance > 240) continue;
        item.speed = between(120, 260) * (1 - distance / 260);
        item.turn = between(-5, 5);
      }
    },
    frame(_, seconds, shown) {
      const visible = fade.step(seconds);
      if (!visible) return;
      time += seconds;
      const { lit, glow, ground, width, light, color } = stage;
      const pile = kind === "pile";
      for (const item of items) {
        if (item.speed || item.hop > 0) {
          item.speed -= 420 * seconds;
          item.hop = Math.max(0, item.hop + item.speed * seconds);
          item.angle += item.turn * seconds;
          if (!item.hop) item.speed = 0;
        }
        const x = item.at * width + (pile ? 0 : Math.sin(time * 0.23 + item.phase) * 16);
        const bob = pile ? 0 : Math.sin(time * 1.3 + item.phase) * 0.8;
        const y = ground - item.up - item.hop + bob;
        const angle = item.angle + (pile ? 0 : Math.sin(time * 0.31 + item.phase) * 0.3);
        const art = arts[item.kind];
        if (!pile) {
          // 浮着的花瓣压出一圈水纹
          lit.globalAlpha = visible * 0.45;
          lit.strokeStyle = color("rain");
          lit.lineWidth = 0.8;
          lit.beginPath();
          lit.ellipse(x, y + 2, item.size * 0.85, item.size * 0.28, 0, 0, TAU);
          lit.stroke();
          if (seconds && Math.random() < seconds * 0.02) water.ripple(x, y + 2, 14);
        }
        lit.globalAlpha = visible * (pile ? 0.92 : 1);
        lit.save();
        lit.translate(x, y);
        lit.scale(1, pile ? 0.62 + Math.min(0.38, item.hop / 40) : 0.6); // 平铺在地上，掀起时立起来
        drawArt(lit, item.flat < 0 ? art.back : art.front, 0, 0, angle, item.flat + Math.sin(item.hop * 0.09) * 0.5, item.size);
        lit.restore();
      }
      lit.globalAlpha = 1;
      if (!pile || !light.strength) return;
      // 湿叶朝光的一面有一道暖色反光
      glow.strokeStyle = color("lamp");
      glow.lineWidth = 1.5;
      glow.lineCap = "round";
      for (const { at, up, hop, size, flat } of items) {
        const [x, y] = [at * width, ground - up - hop];
        const near = clamp(1 - Math.hypot(x - light.x, (y - light.y) * 0.7) / (light.radius * 1.35));
        if (!near) continue;
        glow.globalAlpha = visible * light.strength * near * 0.95;
        glow.beginPath();
        glow.moveTo(x - size * 0.4, y - 1);
        glow.quadraticCurveTo(x, y - 2 - Math.abs(flat) * 5, x + size * 0.4, y - 1);
        glow.stroke();
      }
      // 湿地面映着暖光：正下方一道扁扁的光，光越近越亮
      const near = Math.max(0, 1 - (ground - light.y) / 620);
      const sheen = glow.createRadialGradient(0, 0, 0, 0, 0, 1);
      sheen.addColorStop(0, color("lamp", 0.26));
      sheen.addColorStop(0.5, color("lamp", 0.09));
      sheen.addColorStop(1, color("lamp", 0));
      glow.save();
      glow.translate(light.x, ground - 4);
      glow.scale(250, 26);
      glow.globalAlpha = visible * light.strength * (0.35 + 0.65 * near) * (0.75 + 0.25 * shown);
      glow.fillStyle = sheen;
      glow.fillRect(-1, -1, 2, 2);
      glow.restore();
    },
  } satisfies Element & Record<string, unknown>;
}
