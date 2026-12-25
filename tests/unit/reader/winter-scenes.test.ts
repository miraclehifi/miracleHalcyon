import { describe, expect, it, vi } from "vitest";
import { createEars } from "../../../src/components/reader/scene/painted/ears";
import { createFoliage } from "../../../src/components/reader/scene/painted/foliage";
import type { Bench } from "../../../src/components/reader/scene/painted/painter";
import type { Puppet } from "../../../src/components/reader/scene/painted/puppet";
import { createRabbit } from "../../../src/components/reader/scene/painted/rabbit";
import { createSnowfall, PUSH_LIFE } from "../../../src/components/reader/scene/painted/snowfall";
import { createStars } from "../../../src/components/reader/scene/painted/stars";
import { cast } from "../../../src/components/reader/scene/painted/winter";

// 冬季四种插画版的行为（season-scenes.md"插画版"，US-11 BH-10）
const STEP = 1 / 60;
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (seconds: number, step: (seconds: number, passed: number) => void) => {
  for (let i = 1; i <= Math.round(seconds / STEP); i++) step(STEP, i * STEP);
};
const gl = new Proxy({}, { get: () => () => ({}) }) as WebGL2RenderingContext;
const bench = { gl, link: () => ({ program: {}, at: {} }), vertexArray: () => ({}), attribute: () => ({}), quads: vi.fn() } as unknown as Bench;
const LOOKS = [["clear", "light"], ["clear", "dark"], ["overcast", "light"], ["overcast", "dark"]] as const;
const sceneOf = (weather: "clear" | "overcast", scheme: "light" | "dark") => cast.scene({ season: "winter", weather, scheme });

describe("枝条与积雪", () => {
  it.each(LOOKS)("%s-%s 自带一套枝条：细枝都长在枝干上，贴图不出图集", (weather, scheme) => {
    const { data } = sceneOf(weather, scheme).wear!;
    for (const { size, limbs, twigs, tops } of Object.values(data)) {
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
      // 霜抖不下整块的雪
      if (weather === "clear" && scheme === "dark") expect(tops.every(({ keeps }) => keeps)).toBe(true);
      else expect(tops.some(({ petal }) => petal)).toBe(true);
    }
  });
  it("四套枝条排布相同，换的时候不挪位", () => {
    const [first, ...rest] = LOOKS.map(([weather, scheme]) => sceneOf(weather, scheme).wear!.data);
    for (const data of rest) for (const name of ["left", "right", "branch"] as const) expect(data[name].limbs).toEqual(first[name].limbs);
  });
  it("雪块松脱、落到雪地，过一会儿又积上", () => {
    const { data } = sceneOf("overcast", "light").wear!;
    const foliage = createFoliage(data.branch, seeded(), cast.habit);
    const [loose, land] = [vi.fn(), vi.fn()];
    Object.assign(foliage, { loose, land });
    const snow = data.branch.tops.findIndex(({ petal }) => petal);
    const { root: [x, y] } = data.branch.tops[snow];
    const covered = () => data.branch.tops.filter((_, i) => foliage.ride(i, [0, 0])).length;
    foliage.step(STEP, 819);
    const all = covered();
    foliage.shed(x, y, 3);
    run(2, (s) => foliage.step(s, 819));
    expect(loose).toHaveBeenCalledTimes(3);
    expect(covered()).toBe(all - 3);
    run(3, (s) => foliage.step(s, 819));
    expect(land).toHaveBeenCalledTimes(3);
    for (const [, at] of land.mock.calls) expect(at).toBeGreaterThan(740);
    expect(foliage.falling).toBe(0);
    run(26, (s) => foliage.step(s, 819));
    expect(covered()).toBe(all);
  });
});

const shown = (puppet: Puppet) => {
  puppet.write();
  return Math.max(...puppet.vertices.filter((_, i) => i % 4 === 3));
};

describe("居民", () => {
  it("13 雪兔点一下跳走，6–10 秒后回到原处", () => {
    const rabbit = createRabbit(seeded());
    run(1, (s) => rabbit.step(s, null));
    expect(rabbit.mood).toBe("sitting");
    rabbit.startle();
    let landings = 0;
    let far = 0;
    let backAt = 0;
    run(11, (s, passed) => {
      if (rabbit.step(s, null)) landings++;
      far = Math.max(far, rabbit.x);
      if (rabbit.mood === "away") expect(shown(rabbit.puppet)).toBe(0);
      if (!backAt && passed > 3 && rabbit.mood === "sitting") backAt = passed;
    });
    expect(landings).toBe(8); // 去四跳、回四跳
    expect(far).toBeGreaterThan(280);
    expect(backAt).toBeGreaterThanOrEqual(5.9);
    expect(backAt).toBeLessThanOrEqual(10.2);
    expect(rabbit.x).toBe(0);
    expect(shown(rabbit.puppet)).toBeCloseTo(1);
  });
  it("15 耳朵缩进雪里再伸出来，雪面以下不露馅", () => {
    const ears = createEars(seeded());
    run(1, (s) => ears.step(s, null));
    expect(ears.up).toBeCloseTo(1, 1);
    ears.duck();
    let popped = 0;
    let least = 1;
    run(5, (s) => {
      if (ears.step(s, null)) popped++;
      least = Math.min(least, ears.up);
      ears.puppet.write();
      const ys = ears.puppet.vertices.filter((_, i) => i % 4 === 1 && i < 20 * 18 * 16);
      expect(Math.max(...ys)).toBeLessThanOrEqual(771);
    });
    expect(least).toBeLessThan(0.05);
    expect(popped).toBe(1);
    expect(ears.mood).toBe("listening");
    expect(ears.up).toBeCloseTo(1, 1);
  });
  it.each([null, [1100, 600] as [number, number]])("14 小影子躲开光，光离开 3 秒后回来", async (away) => {
    vi.stubGlobal("Image", class { decode = () => Promise.resolve(); });
    const painter = { bench, addFoliage: () => ({ draw: vi.fn() }) };
    const resident = await sceneOf("clear", "dark").resident(painter as never, {} as never);
    const step = (lamp: [number, number] | null) => (s: number) => resident.step(s, { pointer: null, ceiling: 0, floor: 819, lamp, wide: true });
    run(1, step(away));
    expect(resident.mood).toBe("sitting");
    run(1, step([960, 690]));
    expect(resident.mood).toBe("hiding");
    run(2.7, step(away));
    expect(resident.mood).toBe("hiding");
    run(1.3, step(away));
    expect(resident.mood).toBe("sitting");
    vi.unstubAllGlobals();
  });
});

describe("雪与星", () => {
  it("16 点一下附近的雪花被推开，过几秒回到原来的路线；雪末会散", () => {
    const fall = createSnowfall(bench, { night: true, color: [1, 1, 1], layers: [] }, seeded());
    expect(fall.pushed).toBe(0);
    fall.push(700, 400);
    run(0.25, (s) => fall.step(s));
    expect(fall.pushed).toBeGreaterThan(0.9);
    run(PUSH_LIFE, (s) => fall.step(s));
    expect(fall.pushed).toBe(0);
    fall.burst(700, 760, 16, 1);
    fall.drip(700, 300, 780, 1);
    expect(fall.bits).toBe(17);
    run(4.5, (s) => fall.step(s));
    expect(fall.bits).toBe(0);
  });
  it("14 点一下划过一颗流星，只在天上，随后消失", () => {
    const night = createStars(bench, seeded());
    const size = { width: 1440, height: 819 };
    night.step(STEP, size);
    expect(night.meteor).toBeNull();
    night.shoot([1300, 700]);
    const [x0] = night.meteor!;
    run(0.6, (s) => night.step(s, size));
    const [x, y] = night.meteor!;
    expect(x).toBeLessThan(x0 - 200);
    expect(y).toBeLessThan(819 * 0.45);
    run(0.7, (s) => night.step(s, size));
    expect(night.meteor).toBeNull();
  });
});
