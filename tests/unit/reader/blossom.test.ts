import { describe, expect, it } from "vitest";
import data from "../../../src/components/reader/scene/painted/blossom-data.json";
import { createFoliage, type FoliageData, type Habit } from "../../../src/components/reader/scene/painted/foliage";

// 春季的花枝（season-scenes.md"插画版 · 春季"，US-11 BH-08）
const HABIT: Habit = { turn: 0.45, gravity: 270, drift: 1.9, flutter: 2.6, inward: 38, regrow: [9, 16] };
const part = (name: "left" | "right" | "branch"): FoliageData => ({ size: data.size, ...data[name] }) as FoliageData;
const seeded = () => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};
const FLOOR = 819;
const run = (foliage: ReturnType<typeof createFoliage>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) foliage.step(1 / 60, FLOOR);
};

// [UT-SCENE-BLOSSOM][SC-SCENE-08]
describe("春季的花枝", () => {
  it("每朵花都长在一根存在的花梗上，花梗都连着枝条", () => {
    for (const name of ["left", "right", "branch"] as const) {
      const { limbs, twigs, tops } = part(name);
      expect(tops.length).toBeGreaterThan(20);
      expect(tops.every(({ twig }) => twig >= 0 && twig < twigs.length)).toBe(true);
      // 小枝可以长在另一根小枝上，一路往上总会到枝干（负数为枝干）
      for (const twig of twigs) {
        let on = twig.on[0];
        for (let i = 0; i < twigs.length && on >= 0; i++) on = twigs[on].on[0];
        expect(-1 - on).toBeGreaterThanOrEqual(0);
        expect(-1 - on).toBeLessThan(limbs.length);
      }
    }
  });

  it("四根枝条都点得到，点到的那根会动", () => {
    let limbs = 0;
    for (const name of ["left", "right", "branch"] as const)
      part(name).limbs.forEach((points, i) => {
        limbs++;
        const foliage = createFoliage(part(name), seeded(), HABIT);
        foliage.step(1 / 60, FLOOR);
        const [x, y] = points[Math.floor(points.length / 2)];
        const before = foliage.carry(i, [x, y]);
        expect(foliage.poke(x, y)).toBe(true);
        run(foliage, 0.12);
        const after = foliage.carry(i, [x, y]);
        expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(0.3);
      });
    expect(limbs).toBe(4);
  });

  it("抖落的花瓣会落完，下雨时落到水面交给水面接着漂", () => {
    const dry = createFoliage(part("branch"), seeded(), HABIT);
    const [x, y] = part("branch").tops[0].root;
    dry.shed(x, y, 4);
    run(dry, 0.5);
    expect(dry.falling).toBeGreaterThan(0);
    run(dry, 20);
    expect(dry.falling).toBe(0);

    const wet = createFoliage(part("branch"), seeded(), HABIT);
    const landed: number[] = [];
    wet.land = (_, at) => landed.push(at);
    wet.shed(x, y, 4);
    run(wet, 20);
    expect(wet.falling).toBe(0);
    expect(landed.length).toBeGreaterThan(0);
    expect(landed.every((at) => at > FLOOR - 90 && at <= FLOOR)).toBe(true);
  });
});
