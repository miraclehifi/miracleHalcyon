import { describe, expect, it } from "vitest";
import { foliage, LOOK, type Foliage } from "../../../src/components/reader/branch-foliage";
import { bark, girth, growBranches, growHomeBranches, leavesDue, nearestLeaves, perchSpots, seeded } from "../../../src/components/reader/branches";
import { SEASONS, type Season } from "../../../src/lib/reader/ambience";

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

// TC-US11-02 单元部分（season-scenes.md：春成簇樱花、夏最密、秋约六成、冬积雪）
describe("foliage", () => {
  const plants = ["/posts/a", "/posts/hello", "/", "/posts/写在前面"].map((seed) => growBranches(WIDTH, HEIGHT, blocked, seeded(seed)));
  const grow = (season: Season | null) => plants.map((plant, i) => ({ plant, leaves: foliage(plant, season, seeded(`${season}${i}`)) }));
  const share = (leaves: Foliage[], kind: string) => leaves.filter((leaf) => leaf.kind === kind).length / leaves.length;

  it("总开关关闭：与原来的淡绿叶完全一致", () => {
    for (const { plant, leaves } of grow(null)) {
      expect(leaves.map(({ kind, shape, ...leaf }) => [kind, shape.length, leaf])).toEqual(plant.leaves.map((leaf) => ["leaf", 2, leaf]));
    }
  });

  it("春：樱花 2–4 朵一簇为主，少量花苞与嫩叶", () => {
    for (const { leaves } of grow("spring")) {
      expect(new Set(leaves.map(({ kind }) => kind))).toEqual(new Set(["blossom", "bud", "sprig"]));
      expect(share(leaves, "blossom")).toBeGreaterThan(0.6);
      expect(share(leaves, "bud")).toBeLessThan(0.25);
      const clusters = new Map<string, number>();
      for (const { kind, branch, step, x } of leaves) if (kind !== "sprig") clusters.set(`${branch}/${step}/${x}`, (clusters.get(`${branch}/${step}/${x}`) ?? 0) + 1);
      expect(Math.min(...clusters.values())).toBeGreaterThanOrEqual(2);
      expect(Math.max(...clusters.values())).toBeLessThanOrEqual(8); // 梢头可能与旁边一簇重合
    }
  });

  it("夏：最密，至少多六成；秋：约六成，枫叶与椭圆叶混合", () => {
    for (const { plant, leaves } of grow("summer")) {
      expect(new Set(leaves.map(({ kind }) => kind))).toEqual(new Set(["blade"]));
      expect(leaves.length / plant.leaves.length).toBeGreaterThan(1.55); // 不少于约多六成；枝条短时更密
    }
    for (const { plant, leaves } of grow("autumn")) {
      expect(leaves.length / plant.leaves.length).toBeCloseTo(0.6, 1);
      expect(share(leaves, "maple")).toBeGreaterThan(0.3);
      expect(share(leaves, "oval")).toBeGreaterThan(0.15);
    }
  });

  it("冬：只有积雪，且只堆在不太陡的枝条上", () => {
    for (const { plant, leaves } of grow("winter")) {
      expect(leaves.length).toBeGreaterThan(8);
      expect(new Set(leaves.map(({ kind, angle }) => `${kind} ${angle}`))).toEqual(new Set(["drift 0"]));
      // 近乎竖直的那几段没有雪
      const steep = plant.branches.flatMap(({ points }, branch) => (points.every(([x], i) => !i || Math.abs(x - points[0][0]) < Math.abs(points[i][1] - points[0][1]) * 0.5) ? [branch] : []));
      expect(leaves.filter(({ branch }) => steep.includes(branch))).toEqual([]);
    }
  });

  it("各季：长在枝条上、不早于枝条，同种子相同", () => {
    for (const season of SEASONS) {
      grow(season).forEach(({ plant, leaves }, i) => {
        for (const { x, y, branch, step, at, shape } of leaves) {
          expect(shape.map(({ d }) => d).join("")).not.toMatch(/NaN|undefined/);
          expect([x, y]).toEqual(plant.branches[branch].points[step]);
          expect(at).toBeGreaterThan(plant.branches[branch].at);
        }
        expect(foliage(plant, season, seeded(`${season}${i}`))).toEqual(leaves);
      });
    }
  });
});

describe("foliage 避让", () => {
  it("叶子再大也不伸进文字区与纸张", () => {
    const text = { x0: blocked.x0 + 24, x1: blocked.x1 - 24, bottom: blocked.bottom - 24 };
    const plant = growBranches(WIDTH, HEIGHT, blocked, seeded("/posts/hello"));
    const { blade } = LOOK.summer;
    const usual = blade.size;
    blade.size = [40, 60];
    const leaves = foliage(plant, "summer", seeded("big"), { text, width: WIDTH });
    blade.size = usual;
    expect(leaves.length).toBeGreaterThan(20);
    for (const { x, y, angle, size } of leaves) {
      const tip = [x + Math.cos((angle * Math.PI) / 180) * size, y + Math.sin((angle * Math.PI) / 180) * size];
      expect(tip[0] < WIDTH && !(tip[0] > text.x0 && tip[0] < text.x1 && tip[1] < text.bottom)).toBe(true);
    }
  });
});

describe("perchSpots", () => {
  it("近乎水平、离文字与边缘够远、彼此隔开，每侧最多 3 个", () => {
    let count = 0;
    for (const seed of ["/", "/posts/a", "/posts/hello", "/posts/b"]) {
      const { branches } = growBranches(WIDTH, HEIGHT, blocked, seeded(seed));
      const spots = perchSpots(branches, blocked, WIDTH, HEIGHT);
      count += spots.length;
      expect(spots.length).toBeLessThanOrEqual(3);
      for (const { branch, step, angle } of spots) {
        const [x, y] = branches[branch].points[step];
        expect(Math.abs(angle)).toBeLessThanOrEqual(25);
        expect(x).toBeLessThanOrEqual(WIDTH - 60);
        expect(x > blocked.x0 - 60 && x < blocked.x1 + 60 && y < blocked.bottom + 60).toBe(false);
      }
    }
    expect(count).toBeGreaterThan(4);
  });
});

describe("growHomeBranches", () => {
  it.each([
    [400, 640],
    [400, 671],
    [320, 671],
    [400, 900],
  ])("%i×%i：留在底线以上，右侧上面那根主枝有平缓处", (width, height) => {
    const header = { x0: -24, x1: width, bottom: 92 };
    for (const side of ["left", "right"] as const) {
      const plant = growHomeBranches(width, height, header, side);
      for (const { points } of plant.branches) for (const [, y] of points) expect(y).toBeLessThan(height - 24);
      const spots = perchSpots(plant.branches, null, width, height);
      if (side === "right") expect(spots.some(({ branch, angle }) => plant.branches[branch].points[0][1] < height * 0.7 && plant.branches[branch].depth === 0 && Math.abs(angle) < 10)).toBe(true);
      const seated = foliage(plant, "summer", seeded("x"), { perches: spots });
      for (const { branch, step } of seated) expect(spots.some((spot) => spot.branch === branch && Math.abs(spot.step - step) <= 5)).toBe(false);
    }
  });
});

describe("bark", () => {
  it("根部粗、梢头细", () => {
    for (const depth of [0, 1, 2]) expect(girth(depth, 0)).toBeGreaterThan(girth(depth, 1) * 1.8);
    expect(bark([[0, 0], [6, 0], [12, 0], [18, 0]], 0)).toMatch(/^M.+Z$/);
  });
});
