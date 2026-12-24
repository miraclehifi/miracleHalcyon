import { describe, expect, it } from "vitest";
import { growBranches, leavesDue, nearestLeaves, seeded } from "../../../src/components/reader/branches";

// 文章详情页两侧树枝（reader-post-detail.md"两侧树枝"，TC-US08-10 单元部分）
const WIDTH = 520;
const HEIGHT = 1000;
const blocked = { x0: 267, x1: 505, bottom: 640 };
const pointsOf = (d: string) => {
  const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return Array.from({ length: numbers.length / 2 }, (_, i) => [numbers[i * 2], numbers[i * 2 + 1]]);
};

describe("growBranches", () => {
  it.each(["/posts/a", "/posts/hello", "/posts/写在前面"])("%s：不出界、避开文字区，叶子不早于枝条，同种子相同", (seed) => {
    const plant = growBranches(WIDTH, HEIGHT, blocked, seeded(seed));
    expect(plant.branches.length).toBeGreaterThan(4);
    expect(plant.leaves.length).toBeGreaterThan(20);
    const stems = plant.branches.flatMap(({ d }) => pointsOf(d));
    for (const [x, y] of [...stems, ...plant.leaves.map((leaf) => [leaf.x, leaf.y])]) {
      expect(x).toBeLessThan(WIDTH);
      expect(y).toBeGreaterThan(0);
      expect(x > blocked.x0 + 0.1 && x < blocked.x1 - 0.1 && y < blocked.bottom - 0.1).toBe(false);
    }
    const first = Math.min(...plant.branches.map(({ at }) => at));
    const last = Math.max(...plant.branches.map(({ at, duration }) => at + duration));
    for (const leaf of plant.leaves) {
      expect(leaf.at).toBeGreaterThan(first);
      expect(leaf.at).toBeLessThan(last + 1);
    }
    expect(growBranches(WIDTH, HEIGHT, blocked, seeded(seed))).toEqual(plant);
    expect(growBranches(WIDTH, HEIGHT, blocked, seeded(`${seed}!`))).not.toEqual(plant);
  });
});

describe("leavesDue", () => {
  it("刚打开约三成，读完全部", () => {
    expect(leavesDue(0, 100)).toBe(30);
    expect(leavesDue(50, 100)).toBe(65);
    expect(leavesDue(100, 77)).toBe(77);
    expect(leavesDue(0, 0)).toBe(0);
  });
});

describe("nearestLeaves", () => {
  const row = (count: number, gap: number) => Array.from({ length: count }, (_, i) => ({ x: i * gap, y: 0 }));

  it("取 110px 内的叶子，由近到远；不足 6 片时补最近的，最多 14 片", () => {
    expect(nearestLeaves(row(20, 12), 0, 0).map(({ x }) => x)).toEqual(row(10, 12).map(({ x }) => x));
    expect(nearestLeaves(row(20, 100), 900, 40)).toHaveLength(6);
    expect(nearestLeaves(row(60, 3), 90, 0)).toHaveLength(14);
    expect(nearestLeaves(row(4, 100), 0, 0)).toHaveLength(4);
    expect(nearestLeaves([], 0, 0)).toEqual([]);
  });
});
