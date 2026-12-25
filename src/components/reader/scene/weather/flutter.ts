// 飘落的花瓣与叶子：左右荡着下落、慢慢翻面，落地后停一会儿再淡去；有风时横着飞
import type { Season } from "../../../../lib/reader/ambience";
import type { Stage } from "../types";
import { type Art, createArts, drawArt } from "./art";
import { between, createFlock, type Element, population, push, sideways, TAU } from "./kit";
import type { Moon } from "./moon";
import type { Air } from "./wind";

const REST_SECONDS = 2.4;
const FLY = 640; // 阵风最大时的横向速度

export function createFlutter(air: Air, moon: Moon) {
  let stage: Stage;
  let season: Season | null = null;
  let arts: Art[] = [];
  let style = { count: 0, fall: 40, size: 14, gap: 0 };
  let nextPass = 5;

  const flock = createFlock((scattered) => {
    const kind = Math.floor(Math.random() * arts.length);
    const floor = stage.ground - between(1, 7);
    // 入口在上方，隔开一段随机的距离，落下的时间就错开了
    const ahead = between(20, 40 + style.gap * style.fall);
    return {
      kind,
      art: arts[kind],
      size: style.size * between(0.75, 1.2),
      x: sideways(stage.width),
      y: scattered ? between(-ahead * 0.5, floor - 20) : -ahead,
      vx: 0,
      vy: 0,
      floor,
      pace: between(0.8, 1.25),
      phase: Math.random() * TAU,
      swing: between(0.7, 1.3),
      rate: between(1, 1.7), // 左右荡的快慢
      flip: Math.random() * TAU,
      flipRate: between(0.5, 1.6) * (Math.random() < 0.5 ? -1 : 1),
      angle: Math.random() * TAU,
      spin: between(-0.35, 0.35),
      rest: 0,
    };
  }, 0.5);
  type Item = (typeof flock.motes)[number];

  // 离开月亮上方，正好从月前飘过
  const pass = () => {
    const mote = flock.add(false, true);
    const side = Math.random() < 0.5 ? -1 : 1;
    Object.assign(mote, { x: moon.x + side * between(40, 80), y: moon.y - moon.radius - between(70, 110), vx: 0, drift: 0 });
    mote.vx = -side * 26;
  };

  const place = (mote: Item): [number, number, number, number] => {
    const reach = mote.size * 1.5 * mote.swing;
    const landed = mote.rest > 0;
    return [
      mote.x + Math.sin(mote.phase) * reach,
      landed ? mote.floor : mote.y - Math.cos(mote.phase * 2) * reach * 0.16,
      mote.angle + Math.sin(mote.phase + 0.6) * 0.55,
      landed ? 0.42 * Math.sign(Math.cos(mote.flip) || 1) : Math.cos(mote.flip),
    ];
  };

  return {
    aim(next: Stage, { flutter }, snap) {
      stage = next;
      const turned = season !== stage.look.season;
      season = stage.look.season;
      arts = createArts(stage, season);
      // 换季时飘着的仍是上一季的花瓣，自己落完；只换昼夜则原地换色
      if (!turned) for (const mote of flock.motes) mote.art = arts[mote.kind];
      if (flutter) style = flutter;
      const count = flutter ? Math.max(1, population(flutter.count, stage)) : 0;
      if (!snap) return flock.aim(count);
      if (turned) flock.motes.length = 0;
      flock.snap(count);
    },
    // 没有树枝的窄屏：从点击处落下几片；有树枝时由枝条自己掉
    shed(x: number, y: number) {
      for (let i = 0; i < 4; i++) Object.assign(flock.add(false, true), { x: x + between(-34, 34), y: y + between(-18, 18) });
    },
    push: (x: number, y: number, force: number) => push(flock.motes, x, y, 260, force),
    pass,
    frame(_, seconds, shown) {
      const { lit, glow, ground, width, look } = stage;
      if (moon.risen && look.season === "autumn" && seconds) {
        nextPass -= seconds;
        if (nextPass < 0) {
          nextPass = between(11, 19);
          pass();
        }
      }
      const gust = Math.abs(air.wind);
      flock.step(seconds, (mote) => {
        if (mote.rest && gust > 0.45 && !mote.leaving) {
          // 被阵风重新卷起
          mote.rest = 0;
          mote.vy = -between(60, 190);
        }
        if (mote.rest) mote.rest += seconds;
        else {
          const drag = Math.exp(-seconds * 1.4);
          mote.vx = mote.vx * drag + air.wind * FLY * mote.pace * (1 - drag);
          mote.vy = mote.vy * drag + Math.sin(mote.phase * 1.7) * gust * 90 * (1 - drag);
          // 荡到两头时慢、经过中间时快
          const glide = 0.72 + 0.5 * Math.cos(mote.phase) ** 2;
          mote.phase += mote.rate * seconds * (1 + gust * 1.5);
          mote.flip += mote.flipRate * seconds * (1 + gust * 4);
          mote.angle += (mote.spin + air.wind * 2.2) * seconds;
          mote.x += mote.vx * seconds;
          mote.y += (style.fall * mote.pace * glide * (1 - gust * 0.75) * (mote.leaving ? 1.6 : 1) + mote.vy) * seconds;
          if (mote.x > width + 40) mote.x -= width + 80;
          else if (mote.x < -40) mote.x += width + 80;
          mote.floor = Math.min(mote.floor, ground - 1);
          if (mote.y >= mote.floor && seconds) mote.rest = seconds;
        }
        const [x, y, angle, flip] = place(mote);
        const image = flip < 0 ? mote.art.back : mote.art.front;
        lit.globalAlpha = shown * mote.shown * (1 - Math.min(1, mote.rest / REST_SECONDS) ** 3);
        drawArt(lit, image, x, y, angle, flip, mote.size);
        if (moon.shown && Math.hypot(x - moon.x, y - moon.y) < moon.radius + mote.size) {
          // 经过月前：只在月面上留下剪影
          glow.save();
          glow.beginPath();
          glow.arc(moon.x, moon.y, moon.radius, 0, TAU);
          glow.clip();
          glow.globalAlpha = lit.globalAlpha * moon.shown;
          drawArt(glow, mote.art.dark, x, y, angle, flip, mote.size);
          glow.restore();
        }
        return mote.rest > REST_SECONDS;
      });
      lit.globalAlpha = 1;
    },
  } satisfies Element & Record<string, unknown>;
}
