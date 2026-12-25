// 枝条上长什么（season-scenes.md、US-11 BH-01）：纯函数。枝条形状四季不变，只换叶、花、积雪；season 为 null 时是原来的淡绿叶
import type { Season } from "../../lib/reader/ambience";
import { SHAPES, type FoliageKind, type Shape } from "./branch-shapes";
import { girth, headingAt, smooth, type Blocked, type Branch, type Leaf, type PerchSpot, type Plant } from "./branches";

export interface Foliage extends Leaf {
  kind: FoliageKind;
  shape: Shape;
}
type Spot = Pick<Leaf, "x" | "y" | "branch" | "step" | "at">;

type Range = [number, number];
interface Density {
  low: number; // 至少为原有叶子数的几倍
  high: number; // 枝条短（首页）时最多加密到几倍
  most: number; // 枝条长（文章页）时每侧约多少处就不再加密
}

// 观感只调这里；浓淡见 GrowingBranches.astro 的 --wash、--tint、--edge，颜色见 season.css。
// size 为叶长（px），tones 为三种主色的份数（--leaf、--leaf-lime、--leaf-mint）
export const LOOK = {
  spring: {
    density: { low: 1, high: 1.35, most: 110 } as Density,
    cluster: [2, 4] as Range, // 每簇几朵
    blossom: { size: [13, 23] as Range, tones: [9, 11, 0] },
    bud: { share: 0.14, size: [13, 17] as Range, tones: [1, 0, 0] },
    sprig: { share: 0.18, size: [10, 16] as Range, tones: [0, 0, 1] },
  },
  summer: { density: { low: 1.6, high: 4.2, most: 260 } as Density, blade: { size: [15, 25] as Range, tones: [1, 1, 1] } },
  autumn: {
    keep: 0.6, // 留下原有叶子的比例
    maple: { share: 0.58, size: [17, 27] as Range, tones: [18, 0, 7] },
    oval: { size: [13, 21] as Range, tones: [0, 3, 1] },
  },
  winter: {
    snow: [6.5, 5, 3.6], // 各级枝条上积雪的厚度
    run: [6, 16] as Range, // 每段长几步
    gap: [1, 5] as Range,
    frost: 0.38, // 晴夜薄霜相对积雪的厚度
  },
};
const SEAT_CLEAR = 5; // 居民站的地方前后几步不长叶
const STEEP = 1.1; // 比这更陡就挂不住雪

// 叶子不能进入的地方：居民的位置、文字区、纸张（x ≥ width）
export interface Around {
  perches?: PerchSpot[];
  text?: Blocked | null;
  width?: number;
}

export function foliage(plant: Plant, season: Season | null, random: () => number, { perches = [], text = null, width = Infinity }: Around = {}): Foliage[] {
  if (!season) return plant.leaves.map((leaf) => ({ ...leaf, kind: "leaf", shape: SHAPES.leaf[0] }));
  const between = (low: number, high: number) => low + random() * (high - low);
  const grown: (Foliage & { order: number })[] = [];
  const pick = (tones: number[]) => {
    let left = random() * tones.reduce((sum, share) => sum + share, 0);
    return tones.findIndex((share) => (left -= share) < 0);
  };
  const free = (x: number, y: number, angle: number, size: number) => {
    const room = size * 0.66;
    const cx = x + Math.cos((angle * Math.PI) / 180) * size * 0.55;
    const cy = y + Math.sin((angle * Math.PI) / 180) * size * 0.55;
    return cx + room < width && !(text && cx + room > text.x0 && cx - room < text.x1 && cy - room < text.bottom);
  };
  const add = (spot: Spot, kind: Exclude<FoliageKind, "drift">, angle: number, look: { size: Range; tones: number[] }, order = spot.at + random() * 2.5) => {
    const { x, y, branch, step, at } = spot;
    const size = between(...look.size);
    const tone = pick(look.tones);
    const shape = SHAPES[kind][Math.floor(random() * SHAPES[kind].length)];
    const seat = perches.some((perch) => perch.branch === branch && Math.abs(perch.step - step) <= SEAT_CLEAR);
    if (!seat && free(x, y, angle, size)) grown.push({ x, y, branch, step, at, kind, angle, size, tone, order, shape });
  };

  // 原有的位置，加上在枝条外半段补的；长枝多补
  const sites = ({ low, high, most }: Density): (Spot & { angle: number })[] => {
    const count = plant.leaves.length;
    const lengths = plant.branches.map(({ points }) => points.length);
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const extra = Array.from({ length: Math.round(Math.max(count * low, Math.min(count * high, most))) - count }, () => {
      let left = random() * total;
      const branch = Math.max(0, lengths.findIndex((length) => (left -= length) < 0));
      const { points, depth, at, duration } = plant.branches[branch];
      const ratio = between(depth ? 0.2 : 0.4, 1);
      const step = Math.round(ratio * (points.length - 1));
      const [x, y] = points[step];
      return { x, y, branch, step, at: at + duration * ratio + 0.3, angle: headingAt(points, step) + (random() < 0.5 ? 1 : -1) * between(30, 66) };
    });
    return [...plant.leaves, ...extra];
  };

  if (season === "spring") {
    const { density, cluster, blossom, bud, sprig } = LOOK.spring;
    for (const site of sites(density)) {
      const order = site.at + random() * 2.5;
      if (random() < sprig.share) {
        add(site, "sprig", site.angle, sprig, order);
        continue;
      }
      const count = cluster[0] + Math.floor(random() ** 1.3 * (cluster[1] - cluster[0] + 1));
      const fan = between(40, 58);
      for (let i = 0; i < count; i++) {
        const angle = site.angle + (i - (count - 1) / 2) * fan + between(-9, 9);
        const flower = random() >= bud.share;
        add(site, flower ? "blossom" : "bud", angle, flower ? blossom : bud, order + i * 0.05);
      }
    }
  }

  if (season === "summer") for (const site of sites(LOOK.summer.density)) add(site, "blade", site.angle, LOOK.summer.blade);

  if (season === "autumn") {
    const { keep, maple, oval } = LOOK.autumn;
    const ranked = plant.leaves.map((leaf) => ({ leaf, rank: random() })).sort((a, b) => a.rank - b.rank);
    for (const { leaf } of ranked.slice(0, Math.round(plant.leaves.length * keep))) {
      const down = ((90 - leaf.angle + 540) % 360) - 180; // 叶柄变软，往下垂一点
      const angle = leaf.angle + down * between(0.1, 0.35);
      const red = random() < maple.share;
      add(leaf, red ? "maple" : "oval", angle, red ? maple : oval);
    }
  }

  if (season === "winter") {
    const { snow, run, gap } = LOOK.winter;
    plant.branches.forEach((branch, index) => {
      const last = branch.points.length - 1;
      for (let from = 2; from < last - 5; ) {
        const to = Math.min(last, from + Math.floor(between(...run)));
        const middle = Math.round((from + to) / 2);
        const shape = drift(branch, from, to, snow[branch.depth] * between(0.75, 1.15), random);
        const [x, y] = branch.points[middle];
        const at = branch.at + (branch.duration * middle) / last + 0.3;
        if (shape) grown.push({ x, y, branch: index, step: middle, at, kind: "drift", angle: 0, size: 16, tone: 0, shape, order: at + random() * 2.5 });
        from = to + Math.floor(between(...gap));
      }
    });
  }

  return grown.sort((a, b) => a.order - b.order);
}

// 一段积雪，坐标相对中间的折点：下沿贴着枝条，上沿竖直堆高、有几处起伏，两端收住；太陡的地方挂不住。
// frost 为晴夜的薄霜，由样式决定显示哪一种
function drift({ points, depth }: Branch, from: number, to: number, high: number, random: () => number): Shape | null {
  const run = points.slice(from, to + 1);
  const [ax, ay] = run[0];
  const [bx, by] = run[run.length - 1];
  if (Math.abs(by - ay) > Math.abs(bx - ax) * STEEP) return null;
  const [x0, y0] = points[Math.round((from + to) / 2)];
  const phase = random() * 6;
  const bumpy = 0.14 + random() * 0.16;
  const layer = (thick: number) => {
    const top = run.map(([x, y], k): [number, number] => {
      const swell = Math.max(0, Math.sin((Math.PI * k) / (run.length - 1))) ** 0.5 * (1 + bumpy * Math.sin(k * 1.25 + phase) + 0.1 * Math.sin(k * 2.3 + phase * 2));
      return [x - x0, y - y0 - girth(depth, (from + k) / (points.length - 1)) * 0.3 - thick * swell];
    });
    const base = run.map(([x, y]): [number, number] => [x - x0, y - y0 + 0.4]).reverse();
    return { top, base, outline: `${smooth(top)}L${smooth(base).slice(1)}Z` };
  };
  const { top, base, outline } = layer(high);
  const shaded = smooth(top.map(([x, y], k) => [x, y + (base[top.length - 1 - k][1] - y) * 0.55]));
  return [
    { role: "wash", d: outline },
    { role: "tint", d: `${shaded}L${smooth(base).slice(1)}Z` },
    { role: "edge", d: outline },
    { role: "frost", d: layer(high * LOOK.winter.frost).outline },
  ];
}
