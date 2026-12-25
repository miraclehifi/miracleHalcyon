import { describe, expect, it, vi } from "vitest";
import { cast } from "../../../src/components/reader/scene/painted/autumn";
import cells from "../../../src/components/reader/scene/painted/autumn/cells.json";
import { createBoat } from "../../../src/components/reader/scene/painted/boat";
import { createFoliage } from "../../../src/components/reader/scene/painted/foliage";
import type { Bench } from "../../../src/components/reader/scene/painted/painter";
import type { Puppet } from "../../../src/components/reader/scene/painted/puppet";
import { createSquirrel } from "../../../src/components/reader/scene/painted/squirrel";
import { createWet, type Puddles } from "../../../src/components/reader/scene/painted/wet";

// 秋季四种插画版的行为（season-scenes.md"插画版"，US-11 BH-11）
const STEP = 1 / 60;
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (seconds: number, step: (seconds: number, passed: number) => void) => {
  for (let i = 1; i <= Math.round(seconds / STEP); i++) step(STEP, i * STEP);
};
const LOOKS = [["clear", "light"], ["clear", "dark"], ["overcast", "light"], ["overcast", "dark"]] as const;
const sceneOf = (weather: "clear" | "overcast", scheme: "light" | "dark") => cast.scene({ season: "autumn", weather, scheme });
const reeds = sceneOf("overcast", "light").wear!;

describe("枫枝与芦苇", () => {
  it.each([["枫枝", Object.values(cast.data)], ["芦苇", [...Object.values(reeds.data), reeds.phone!]]] as const)("%s：细枝都长在枝干上，贴图不出图集", (_, parts) => {
    for (const { size, limbs, twigs, tops } of parts) {
      twigs.forEach((_, from) => {
        let at = from;
        for (let i = 0; at >= 0 && i < 6; i++) [at] = twigs[at].on;
        expect(at).toBeLessThan(0);
        expect(limbs[-1 - at]).toBeDefined();
      });
      for (const { twig, at: [x, y, w, h] } of tops) {
        expect(twigs[twig]).toBeDefined();
        expect(x >= 0 && y >= 0 && x + w <= size[0] && y + h <= size[1]).toBe(true);
      }
    }
  });
  it("只有湖雨换成芦苇，且不掉东西、几乎没有风；其余三种共用枫枝", () => {
    expect(LOOKS.map(([weather, scheme]) => Boolean(sceneOf(weather, scheme).wear))).toEqual([false, false, true, false]);
    for (const { tops } of [...Object.values(reeds.data), reeds.phone!]) expect(tops.every(({ keeps }) => keeps)).toBe(true);
    expect(sceneOf("overcast", "light").habit!.wind).toBeLessThan(0.2);
  });
  it("枫叶掉下后落到地上，几分钟内枝上不会又长回来", () => {
    const foliage = createFoliage(cast.data.branch, seeded(), cast.habit);
    const land = vi.fn();
    Object.assign(foliage, { land });
    const { root: [x, y] } = cast.data.branch.tops.find(({ petal }) => petal)!;
    const covered = () => cast.data.branch.tops.filter((_, i) => foliage.ride(i, [0, 0])).length;
    foliage.step(STEP, 819);
    const all = covered();
    foliage.shed(x, y, 3);
    run(20, (s) => foliage.step(s, 819));
    expect(land).toHaveBeenCalledTimes(3);
    expect(foliage.falling).toBe(0);
    run(100, (s) => foliage.step(s, 819));
    expect(covered()).toBe(all - 3);
    run(190, (s) => foliage.step(s, 819));
    expect(covered()).toBe(all);
  });
});

const shown = (puppet: Puppet) => {
  puppet.write();
  return Math.max(...puppet.vertices.filter((_, i) => i % 4 === 3));
};

describe("居民", () => {
  const seat = { x: 1350, y: 304, angle: 0, speed: 0 };
  it("09 松鼠点一下跳出画面，6–10 秒后回到原处", () => {
    const squirrel = createSquirrel(cells["squirrel-sun"], true, seeded());
    run(1, (s) => squirrel.step(s, seat, null));
    expect(squirrel.mood).toBe("sitting");
    squirrel.startle();
    const events: string[] = [];
    let far = 0;
    let backAt = 0;
    run(11, (s, passed) => {
      const event = squirrel.step(s, seat, null);
      if (event) events.push(event);
      far = Math.max(far, squirrel.x);
      if (squirrel.mood === "away") expect(shown(squirrel.puppet)).toBe(0);
      if (!backAt && passed > 3 && squirrel.mood === "sitting") backAt = passed;
    });
    expect(events).toEqual(["left", "landed"]);
    expect(seat.x + far - 60).toBeGreaterThan(1440); // 整只都在画面外
    expect(backAt).toBeGreaterThanOrEqual(5.9);
    expect(backAt).toBeLessThanOrEqual(10.2);
    expect(squirrel.x).toBe(0);
    expect(shown(squirrel.puppet)).toBeCloseTo(1);
  });
  it("11 荷叶下的松鼠只在原地一惊", () => {
    const squirrel = createSquirrel(cells["squirrel-rain"], false, seeded());
    run(1, (s) => squirrel.step(s, seat, null));
    squirrel.startle();
    expect(squirrel.mood).toBe("startled");
    run(2, (s) => {
      expect(squirrel.step(s, seat, null)).toBeNull();
      expect(squirrel.x).toBe(0);
    });
    expect(squirrel.mood).toBe("sitting");
  });
  it("12 光靠近时小影子压低叶子，光走开 3 秒后抬起；点一下船晃几下再停", () => {
    const boat = createBoat(cells.boat, seeded());
    const step = (lamp: [number, number] | null) => (s: number) => boat.step(s, [0, 0], lamp);
    const brim = () => Math.max(...boat.roof.edge.map(([, y]) => y));
    run(2, step([300, 400]));
    expect(boat.mood).toBe("sitting");
    const open = brim();
    run(1, step([950, 660]));
    expect(boat.mood).toBe("hiding");
    expect(brim()).toBeGreaterThan(open + 2);
    run(2.7, step([300, 400]));
    expect(boat.mood).toBe("hiding");
    run(1, step([300, 400]));
    expect(boat.mood).toBe("sitting");

    const swing = (seconds: number) => {
      let most = 0;
      run(seconds, (s) => {
        boat.step(s, [0, 0], null);
        most = Math.max(most, Math.abs(boat.tilt));
      });
      return most;
    };
    const calm = swing(6);
    boat.tap([800, 700]);
    expect(swing(3)).toBeGreaterThan(calm * 1.8);
    swing(12);
    expect(swing(6)).toBeLessThan(calm * 1.5);
  });
});

describe("湖面", () => {
  const around = { width: 1440, height: 819, ratio: 1, lamp: { x: 0, y: 0, strength: 0 }, text: [], hang: [], roof: null };
  const SHEET = { size: [100, 100], petals: [[0, 0, 40, 40]], blooms: [[40, 0, 40, 40]] };
  const flood = (puddles: Puddles) => {
    let places = new Float32Array();
    const gl = new Proxy({}, { get: (_, name) => (name === "bufferSubData" ? (_: number, __: number, data: Float32Array) => data.length === 49 * 16 && places.length === 0 && (places = data.slice()) : () => ({})) }) as WebGL2RenderingContext;
    const bench = { gl, link: () => ({ program: {}, at: {} }), vertexArray: () => ({}), attribute: () => ({}), quads: vi.fn() } as unknown as Bench;
    const sheets: Puppet[] = [];
    const painter = { bench, addFoliage: (_: unknown, sheet: Puppet) => (sheets.push(sheet), { draw: vi.fn() }) };
    const wet = createWet(painter as never, {} as never, [SHEET, { ...SHEET, scale: 0.4 }], seeded());
    wet.rain(puddles, true);
    run(3, (s) => wet.step(s, around));
    // 每圈涟漪、每片浮叶的中心
    const centres = (data: Float32Array, seen: (at: number) => boolean) =>
      Array.from({ length: data.length / 16 }, (_, i) => i * 16)
        .filter(seen)
        .map((at) => [(data[at] + data[at + 12]) / 2, (data[at + 1] + data[at + 13]) / 2]);
    const look = () => {
      places = new Float32Array();
      wet.back(around);
      const sheet = sheets[puddles.floats ?? 0];
      sheet.write();
      return { ripples: centres(places, (at) => places[at] !== places[at + 8]), floats: centres(sheet.vertices, (at) => sheet.vertices[at + 3] > 0) };
    };
    return { wet, look };
  };
  vi.stubGlobal("innerWidth", 1440);
  vi.stubGlobal("innerHeight", 819);

  it("涟漪和浮叶铺满整片湖，不越过对岸；点一下推开附近的浮叶", () => {
    const { wet, look } = flood({ night: false, list: [], lake: { top: 690, low: 812 }, floats: 1 });
    const { ripples, floats } = look();
    expect(ripples.length).toBeGreaterThan(20);
    expect(floats.length).toBeGreaterThan(8);
    for (const [, y] of [...ripples, ...floats]) {
      expect(y).toBeGreaterThan(680);
      expect(y).toBeLessThan(830);
    }
    expect(Math.max(...ripples.map(([x]) => x)) - Math.min(...ripples.map(([x]) => x))).toBeGreaterThan(1000);
    // 离点的地方越近漂开得越多，远处的不受影响
    const [from] = floats[0];
    wet.tap(from - 20, 750);
    run(0.5, (s) => wet.step(s, around));
    const after = look().floats;
    expect(after).toHaveLength(floats.length);
    expect(after[0][0]).toBeGreaterThan(from + 8);
    for (const [i, [x]] of floats.entries()) if (Math.abs(x - from) > 260) expect(Math.abs(after[i][0] - x)).toBeLessThan(4);
  });
  it("没有湖的季节照旧：涟漪只落在水洼那一条里", () => {
    const { look } = flood({ night: false, list: [[720, 780, 200, 20]] });
    for (const [x, y] of look().ripples) {
      expect(Math.abs(x - 720)).toBeLessThan(230);
      expect(y).toBeGreaterThan(740);
    }
  });
});
