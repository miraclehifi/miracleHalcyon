import { describe, expect, it } from "vitest";
import { createBeads, type Roof, type Shower } from "../../../src/components/reader/scene/painted/beads";
import spots from "../../../src/components/reader/scene/painted/blossom-beads.json";
import data from "../../../src/components/reader/scene/painted/blossom-data.json";
import { createFoliage } from "../../../src/components/reader/scene/painted/foliage";
import type { Point } from "../../../src/components/reader/scene/painted/kitten-rig";
import type { Bench } from "../../../src/components/reader/scene/painted/painter";
import { createUmbrella } from "../../../src/components/reader/scene/painted/umbrella";

// 春雨里的水珠与叶伞（season-scenes.md"插画版 · 春季"，US-11 BH-08）
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const bench = { gl: {}, link: () => ({ program: {}, at: {} }), vertexArray: () => ({}), attribute: () => ({}), quads: () => {} } as unknown as Bench;
const play = (seconds: number, step: (seconds: number) => void) => {
  for (let i = 0; i < seconds * 60; i++) step(1 / 60);
};

// [UT-SCENE-BEADS][SC-SCENE-08]
describe("枝上的水珠", () => {
  it.each(["left", "right", "branch"] as const)("%s：挂点跟着枝条走，掉了一瓣的花上没有", (name) => {
    const branch = createFoliage({ size: data.size, ...data[name] }, seeded());
    const at = (i: number) => branch.ride(spots[name][i][2], [spots[name][i][0], spots[name][i][1]]);
    branch.step(1 / 60, 819);
    spots[name].forEach(([x, y], i) => expect(Math.hypot(at(i)![0] - x, at(i)![1] - y)).toBeLessThan(4));
    const before = spots[name].map((_, i) => at(i)!);
    branch.poke(...(spots[name][2].slice(0, 2) as Point));
    play(0.15, (seconds) => branch.step(seconds, 819));
    expect(Math.max(...before.map(([x, y], i) => Math.hypot(at(i)![0] - x, at(i)![1] - y)))).toBeGreaterThan(3);
    for (const [x, y] of spots[name]) branch.shed(x, y, 6);
    play(2, (seconds) => branch.step(seconds, 819));
    expect(spots[name].some((_, i) => at(i) === null)).toBe(true);
  });

  const shower = (hang: (Point | null)[], roof: Roof | null, ripples: number[][]): Shower => ({ hang, roof, zoom: 1, raining: true, below: () => ({ y: 780, wet: true }), ripple: (x, y) => ripples.push([x, y]) });

  it("攒满后落到水面起涟漪；点一下，附近的先落、远处的不动", () => {
    const beads = createBeads(bench, seeded());
    const ripples: number[][] = [];
    const near: Point = [100, 300];
    const far: Point = [900, 300];
    play(0.5, (seconds) => beads.step(seconds, shower([near, near, near, near, far], null, ripples)));
    expect(ripples).toEqual([]);
    beads.knock(110, 310);
    play(1.2, (seconds) => beads.step(seconds, shower([near, near, near, near, far], null, ripples)));
    expect(ripples.length).toBeGreaterThan(0);
    expect(ripples.every(([x, y]) => x === 100 && y === 780)).toBe(true);
    play(20, (seconds) => beads.step(seconds, shower([null, null, null, null, far], null, ripples)));
    expect(ripples.some(([x]) => x === 900)).toBe(true);
  });

  it("叶伞每隔几秒滴一滴到脚边", () => {
    const beads = createBeads(bench, seeded());
    const ripples: number[][] = [];
    const roof: Roof = { tip: [500, 700], edge: [[500, 700], [550, 670], [600, 690]], ground: 790 };
    play(12, (seconds) => beads.step(seconds, shower([], roof, ripples)));
    expect(ripples.length).toBeGreaterThanOrEqual(3);
    expect(ripples.length).toBeLessThanOrEqual(8);
    expect(ripples.every(([x, y]) => x === 500 && y === 790)).toBe(true);
  });
});

// [UT-SCENE-ROOF][SC-SCENE-08]
describe("小影子的叶伞", () => {
  it("叶子遮在头顶；躲进暗处后没有遮挡", () => {
    const umbrella = createUmbrella(() => 0.5);
    const step = (lamp: Point | null) => (seconds: number) => umbrella.step(seconds, { from: 848, to: 1052, y: 787 }, lamp);
    play(2, step(null));
    const { tip, edge, ground } = umbrella.roof!;
    expect(Math.min(...edge.map(([, y]) => y))).toBeLessThan(tip[1]);
    expect(tip[1]).toBeLessThan(ground - 60);
    expect(Math.abs(edge[0][0] - edge[edge.length - 1][0])).toBeGreaterThan(80);
    play(2, step([umbrella.at, 740]));
    expect(umbrella.roof).toBeNull();
  });
});
