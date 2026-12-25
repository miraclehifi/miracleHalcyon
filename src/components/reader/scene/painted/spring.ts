// 春季的清单（season-scenes.md"插画版"）：四根樱花枝、花瓣，四种天气与昼夜各自的色调、雨和居民。四根枝条共用一张图集
import blossomUrl from "../../../../assets/season/spring/blossom.webp?url";
import smallUrl from "../../../../assets/season/spring/blossom-small.webp?url";
import puffedUrl from "../../../../assets/season/spring/puffed.webp?url";
import shadowUrl from "../../../../assets/season/spring/shadow.webp?url";
import sparrowUrl from "../../../../assets/season/spring/sparrow.webp?url";
import beads from "./blossom-beads.json";
import data from "./blossom-data.json";
import type { FoliageData } from "./foliage";
import type { Point } from "./kitten-rig";
import type { Cast, PartName, Scene } from "./live";
import { loadImage } from "./painter";
import { createPeek } from "./peek";
import { createPuffed } from "./puffed";
import { createPuppet } from "./puppet";
import { createSparrow } from "./sparrow";
import { SPRING_NIGHT, SPRING_RAIN } from "./tone";
import { createUmbrella, type Ground } from "./umbrella";
import { createWet } from "./wet";

const SEAT: Point = [1373, 306.5]; // 麻雀的脚
const { size } = data;
// 前排的花里隔几朵挑一朵站到灯的前面，灯照过来时成暗影
const part = (name: PartName): FoliageData => {
  const { tops, ...rest } = data[name];
  let front = 0;
  return { size, ...rest, tops: tops.map((top) => ({ ...top, ahead: Boolean(top.front) && !("keeps" in top) && front++ % 3 === 1 })) };
};
const BLOOMS = [[325, 709, 214, 201], [759, 709, 183, 196]]; // 图集里正对着人的两朵，雨天浮在水上

const day: Scene = {
  shed: [6, 3],
  drizzle: [0.5, 1.4],
  async resident(painter, { branch }) {
    const sparrow = createSparrow();
    const view = painter.addFoliage(await loadImage(sparrowUrl), sparrow.puppet, true);
    return {
      get calm() {
        return sparrow.calm;
      },
      get mood() {
        return sparrow.mood;
      },
      step(seconds, { pointer, ceiling }) {
        const event = sparrow.step(seconds, branch.carry(0, SEAT), pointer, ceiling);
        if (!event) return;
        // 起飞时蹬一下枝条，抖落几瓣；落回来时枝条一沉
        branch.poke(SEAT[0] - 20, SEAT[1], event === "left" ? 0.6 : 0.75);
        if (event === "left") branch.shed(SEAT[0] - 90, SEAT[1], 3);
      },
      tap() {
        sparrow.startle();
      },
      draw: view.draw,
    };
  },
};

const night: Scene = {
  tone: SPRING_NIGHT,
  habit: { gravity: 105, drift: 1.2, flutter: 2.4, inward: 22 },
  shed: [7, 5],
  drizzle: [1.2, 2.8],
  async resident(painter, { branch }) {
    const peek = createPeek(SEAT);
    const [shadow, blossom] = await Promise.all([loadImage(shadowUrl), loadImage(window.innerWidth < 1280 ? smallUrl : blossomUrl)]);
    const body = painter.addFoliage(shadow, peek.puppet, true);
    // 挡在前面的那丛花：跟着枝条动，也受夜色与灯光影响；刚来时依次开出来
    const clump = createPuppet(size, data.cover.map((from) => ({ from, art: [0, 0, from[2], from[3]], cols: 1, rows: 1 })));
    const cover = painter.addFoliage(blossom, clump);
    let grown = 0;
    let clock = 0;
    return {
      get calm() {
        return peek.calm && grown >= 1;
      },
      get mood() {
        return peek.mood;
      },
      step(seconds, { lamp }) {
        const seat = branch.carry(0, SEAT);
        clock += seconds;
        grown = Math.min(1, grown + seconds / 0.9);
        peek.step(seconds, seat, lamp);
        const [c, s] = [Math.cos(seat.angle), Math.sin(seat.angle)];
        data.cover.forEach(([, , w, h, cx, cy, rot, scale], i) => {
          const open = Math.min(1, Math.max(0, grown * 2 - i / data.cover.length));
          const angle = rot + 0.025 * Math.sin(clock * 1.1 + i * 1.7) + seat.speed * 0.04;
          const [rc, rs] = [Math.cos(angle) * scale * (0.3 + 0.7 * open), Math.sin(angle) * scale * (0.3 + 0.7 * open)];
          clump.pose(i, (x, y) => {
            const dx = cx - SEAT[0] + (x - w / 2) * rc - (y - h / 2) * rs;
            const dy = cy - SEAT[1] + (x - w / 2) * rs + (y - h / 2) * rc;
            return [seat.x + dx * c - dy * s, seat.y + dx * s + dy * c];
          }, 1, open);
        });
      },
      tap: peek.tap,
      draw(place) {
        body.draw(place);
        cover.draw(place);
      },
    };
  },
};

// 雨天的花瓣沾了水，落得快些、直些
const SOAKED = { gravity: 330, drift: 1.1, flutter: 1.7, inward: 18 };

const rain: Scene = {
  tone: SPRING_RAIN,
  habit: SOAKED,
  shed: [4, 1],
  drizzle: [1.6, 3.4],
  puddles: { night: false, list: [[250, 792, 210, 17], [560, 776, 120, 9], [880, 797, 190, 15], [1010, 752, 90, 7], [1230, 790, 200, 18], [420, 748, 70, 5]] },
  async resident(painter, { branch }) {
    const puffed = createPuffed();
    const view = painter.addFoliage(await loadImage(puffedUrl), puffed.puppet, true);
    return {
      get calm() {
        return puffed.calm;
      },
      get mood() {
        return puffed.mood;
      },
      step(seconds, { pointer }) {
        puffed.step(seconds, branch.carry(0, SEAT), pointer);
      },
      tap: puffed.tap,
      draw: view.draw,
    };
  },
};

const WIDE_GROUND: Ground = { from: 848, to: 1052, y: 787 };
const NARROW_GROUND = { from: 922, to: 985 }; // 手机：枝条左边的空地，站得比季节入口高一点，首屏就能看到

const rainNight: Scene = {
  tone: SPRING_NIGHT,
  habit: SOAKED,
  shed: [4, 1],
  drizzle: [1.8, 3.8],
  puddles: { night: true, list: [[250, 792, 210, 16], [560, 778, 120, 8], [1090, 786, 250, 22], [1370, 800, 110, 12]] },
  async resident(painter) {
    const umbrella = createUmbrella();
    const view = painter.addFoliage(await loadImage(shadowUrl), umbrella.puppet, true);
    return {
      calm: false,
      get mood() {
        return umbrella.mood;
      },
      step(seconds, { lamp, wide, floor }) {
        umbrella.step(seconds, wide ? WIDE_GROUND : { ...NARROW_GROUND, y: floor - 100 }, lamp);
      },
      get roof() {
        return umbrella.roof;
      },
      tap: umbrella.tap,
      draw: view.draw,
    };
  },
};

export const cast: Cast = {
  images: { left: blossomUrl, right: blossomUrl, branch: blossomUrl },
  small: smallUrl,
  data: { left: part("left"), right: part("right"), branch: part("branch") },
  habit: { turn: 0.45, gravity: 270, drift: 1.9, flutter: 2.6, inward: 38, regrow: [9, 16] },
  narrow: { left: 1050, top: 60, width: 390, above: 110 },
  avoidText: true,
  scene: ({ weather, scheme }) => (weather === "clear" ? (scheme === "light" ? day : night) : scheme === "light" ? rain : rainNight),
  wet: (painter, image) => createWet(painter, image, { size, petals: data.petals, blooms: BLOOMS }),
  beads,
};
