import { describe, expect, it } from "vitest";
import { growBranches, seeded } from "../../../src/components/reader/branches";
import { bend, createSpring, stepSpring, swayLimits } from "../../../src/components/reader/branch-sway";

// 滚动时树枝摇摆（reader-post-detail.md"两侧树枝"，TC-US08-14 单元部分）
const WIDTH = 520;
const blocked = { x0: 267, x1: 505, bottom: 640 };
const plant = growBranches(WIDTH, 1000, blocked, seeded("/posts/hello"));
const lengthOf = (points: [number, number][]) => points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0);

describe("bend", () => {
  it("不弯时等于原来的形状", () => {
    const poses = bend(plant.branches, plant.branches.map(() => 0));
    poses.forEach(({ points }, i) =>
      points.forEach(([x, y], j) => {
        expect(x).toBeCloseTo(plant.branches[i].points[j][0], 6);
        expect(y).toBeCloseTo(plant.branches[i].points[j][1], 6);
      }),
    );
  });

  it("根部不动，分枝不脱离主枝，枝长不变，梢头位移最大", () => {
    const poses = bend(plant.branches, plant.branches.map(() => 10));
    plant.branches.forEach((branch, i) => {
      const { points } = poses[i];
      const start = branch.parent < 0 ? branch.points[0] : poses[branch.parent].points[branch.from];
      expect(points[0]).toEqual(start);
      expect(lengthOf(points)).toBeCloseTo(lengthOf(branch.points), 4);
    });
    const moved = poses[0].points.map(([x, y], j) => Math.hypot(x - plant.branches[0].points[j][0], y - plant.branches[0].points[j][1]));
    expect(moved.at(-1)).toBeGreaterThan(moved[Math.floor(moved.length / 2)]);
    expect(moved.at(-1)).toBeGreaterThan(10);
  });
});

describe("stepSpring", () => {
  it("松开后越过平衡点来回荡，5 秒内静止", () => {
    const spring = { ...createSpring(5), angle: 8 };
    const seen: number[] = [];
    for (let i = 0; i < 300; i++) seen.push(stepSpring(spring, 0, 1 / 60));
    expect(Math.min(...seen)).toBeLessThan(-1);
    expect(Math.max(...seen.slice(60, 120))).toBeLessThan(6);
    expect(Math.abs(seen.at(-1)!)).toBeLessThan(0.1);
  });
});

describe("swayLimits", () => {
  it("弯到上限时枝叶不进入侧栏文字与纸张", () => {
    const text = { x0: blocked.x0 + 24, x1: blocked.x1 - 24, bottom: blocked.bottom - 24 };
    const limits = swayLimits(plant, text, WIDTH);
    expect(limits).toHaveLength(plant.branches.length);
    for (const side of ["up", "down"] as const) {
      const poses = bend(plant.branches, limits.map((limit) => limit[side]));
      for (const { points } of poses) for (const [x, y] of points) expect(x < WIDTH && !(x > text.x0 && x < text.x1 && y < text.bottom)).toBe(true);
    }
    expect(limits.some(({ up, down }) => Math.abs(up) > 5 || Math.abs(down) > 5)).toBe(true);
  });
});
