import Matter from "matter-js";
import { describe, expect, it } from "vitest";
import { createPile } from "../../../src/components/reader/bulb-physics";

// 固定种子，结果可重复
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// 任意两个灯泡（各部分两两比较）的最大重叠深度，px
function maxOverlap(bodies: readonly Matter.Body[]): number {
  let depth = 0;
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++)
      for (const a of bodies[i].parts.slice(1))
        for (const b of bodies[j].parts.slice(1)) depth = Math.max(depth, Matter.Collision.collides(a, b)?.depth ?? 0);
  return depth;
}

// 灯泡堆叠（US-04 BH-11）：坐标以地面为 y = 0，向上为负；x、y 为 46×78 图形的中心
describe("灯泡堆叠", () => {
  it.each([
    [496, 20, 1],
    [496, 20, 7],
    [256, 10, 3],
    [200, 8, 5],
  ])("宽 %i、%i 个（种子 %i）落定后都在墙内、地面以上，互不重叠", (width, count, seed) => {
    const pile = createPile(width, seeded(seed));
    pile.settle(count, 1080);

    expect(pile.settled).toBe(true);
    expect(pile.bulbs).toHaveLength(count);
    for (const { x, y } of pile.bulbs) {
      expect(x).toBeGreaterThan(15);
      expect(x).toBeLessThan(width - 15);
      expect(y).toBeLessThan(-15);
      expect(y).toBeGreaterThan(-320); // 堆高有限，不会顶到屏幕上半部
    }
    expect(maxOverlap(pile.bodies)).toBeLessThan(3);
  });

  it("投放从指定高度以上开始，逐步落下", () => {
    const pile = createPile(496, seeded(2));
    pile.drop(1080);
    const start = pile.bulbs[0].y;
    expect(start).toBeLessThan(-1080);
    for (let i = 0; i < 30; i++) pile.step();
    expect(pile.bulbs[0].y).toBeGreaterThan(start);
    expect(pile.settled).toBe(false);
  });

  it.each([1, 7])("落定后弹起会重新落下，再次落定时仍在墙内、互不重叠（种子 %i）", (seed) => {
    const pile = createPile(496, seeded(seed));
    pile.settle(20, 1080);
    const top = () => Math.min(...pile.bulbs.map(({ y }) => y));
    const before = top();

    pile.toss();
    expect(pile.settled).toBe(false);
    let highest = before;
    for (let i = 0; i < 1200 && !pile.settled; i++) {
      pile.toss(); // 连续滚动：还在空中的不再弹，不会越飞越高
      if (i > 120) break;
      pile.step();
      highest = Math.min(highest, top());
    }
    expect(highest).toBeLessThan(before - 60);
    expect(highest).toBeGreaterThan(-700);

    pile.settle(20, 1080);
    expect(pile.bulbs).toHaveLength(20);
    for (const { x, y } of pile.bulbs) {
      expect(x).toBeGreaterThan(15);
      expect(x).toBeLessThan(481);
      expect(y).toBeLessThan(-15);
      expect(y).toBeGreaterThan(-320);
    }
    expect(maxOverlap(pile.bodies)).toBeLessThan(3);
  });
});
