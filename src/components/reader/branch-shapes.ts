// 四季叶、花的形状（season-scenes.md"质感"）：水彩分层——主色平涂、错开的第二层、更深的薄边、叶脉。
// 坐标：原点是叶柄，向 x 正方向长，最远 16；每种备几个随机变体，几百片叶子共用
import { seeded } from "./branches";

export type FoliageKind = "leaf" | "blossom" | "bud" | "sprig" | "blade" | "maple" | "oval" | "drift";
export type LayerRole = "wash" | "tint" | "edge" | "vein" | "core" | "stalk" | "frost";
export type Shape = { role: LayerRole; d: string }[];
type Transform = (x: number, y: number) => [number, number];

const RAD = Math.PI / 180;
const random = seeded("foliage");
const between = (low: number, high: number) => low + random() * (high - low);

// 路径里只用成对的绝对坐标，逐对变换
const trace = (d: string, transform: Transform) =>
  d.replace(/(-?\d*\.?\d+)[ ,]?(-?\d*\.?\d+)/g, (_, x, y) =>
    transform(Number(x), Number(y))
      .map((value) => value.toFixed(2))
      .join(" "),
  );
const turned = (scale: number, degrees: number, dx = 0, dy = 0): Transform => {
  const cos = Math.cos(degrees * RAD) * scale;
  const sin = Math.sin(degrees * RAD) * scale;
  return (x, y) => [x * cos - y * sin + dx, x * sin + y * cos + dy];
};

const offset = turned(1, 0, 0.35, 0.3); // 底色与边线错开一点，像没有对准的套色

// 带缺口的樱花花瓣，长 1
const PETAL = "M0 0C.12-.3 .42-.56 .78-.42C.96-.35 1.04-.2 1-.1L.87 0L1 .1C1.04 .2 .96 .35 .78 .42C.42 .56 .12 .3 0 0Z";

function blossom(): Shape {
  const radius = between(6.2, 7.6);
  const spin = random() * 72;
  const tilt = random() * 180;
  const squash = between(0.7, 1); // 朝向不同，有正有侧
  const x0 = 16 - radius;
  const y0 = between(-0.8, 0.8);
  const flat = turned(1, -tilt);
  const back = turned(1, tilt, x0, y0);
  const facing = (transform: Transform): Transform => (x, y) => {
    const [u, v] = flat(...transform(x, y));
    return back(u, v * squash);
  };
  const petals = Array.from({ length: 5 }, (_, i) => ({ angle: spin + i * 72 + between(-5, 5), size: radius * between(0.9, 1.02) }));
  const outline = petals.map(({ angle, size }) => trace(PETAL, facing(turned(size, angle)))).join("");
  const blush = petals.map(({ angle, size }) => trace(PETAL, facing(turned(size * 0.56, angle + 5)))).join("");
  const stamens = petals.map(({ angle }, i) => {
    const long = radius * (i % 2 ? 0.34 : 0.44);
    return trace(`M.1 0L${long.toFixed(2)} 0`, facing(turned(1, angle + 30)));
  });
  const anthers = petals.map(({ angle }, i) => {
    const long = (radius * (i % 2 ? 0.34 : 0.44)).toFixed(2);
    return trace(`M${long} 0L${long} .05`, facing(turned(1, angle + 30)));
  });
  return [
    { role: "stalk", d: `M0 0Q${(x0 * 0.5).toFixed(1)} ${between(-2, 2).toFixed(1)} ${x0.toFixed(1)} ${y0.toFixed(1)}` },
    { role: "wash", d: trace(outline, offset) },
    { role: "tint", d: blush },
    { role: "edge", d: outline },
    { role: "vein", d: stamens.join("") },
    { role: "core", d: anthers.join("") + trace("M0 0L.05 0", facing(turned(1, 0))) },
  ];
}

function bud(): Shape {
  const curve = between(-1.6, 1.6);
  const tip = turned(1, between(-12, 12), 9, 0);
  const body = trace("M0 0C1-2.6 4.4-3 6.6-.4C5 2.8 1.2 2.6 0 0Z", tip);
  return [
    { role: "stalk", d: `M0 0Q5 ${curve.toFixed(1)} 9 0` },
    { role: "wash", d: body },
    { role: "tint", d: body },
    { role: "edge", d: body },
    { role: "vein", d: trace("M.6-.6Q3.4-1.4 5.8-.5", tip) },
  ];
}

// 沿中轴弯一点的叶子：half 为上半边轮廓，下半边镜像后略收；pairs 为侧脉对数
function simple(half: string, from: number, width: number, pairs: number): Shape {
  const curl = between(-0.012, 0.012);
  const lower = between(0.82, 1);
  const upper: Transform = (x, y) => [x, y * width + curl * x * x];
  const under: Transform = (x, y) => [x, -y * width * lower + curl * x * x];
  const top = trace(`M${from} 0C${half} 16 0`, upper);
  const bottom = trace(`M${from} 0C${half} 16 0`, under);
  const [, c1, c2] = bottom.match(/C(\S+ \S+) (\S+ \S+)/)!;
  const start = bottom.slice(1, bottom.indexOf("C"));
  const outline = `${top}C${c2} ${c1} ${start}Z`;
  const veins = Array.from({ length: pairs }, (_, i) => {
    const x = from + ((14 - from) * (i + 0.7)) / (pairs + 0.6);
    const reach = Math.sin((Math.PI * (x - from + 1.6)) / (17 - from)) * 2.6;
    return [upper, under].map((side) => trace(`M${x.toFixed(2)} 0Q${(x + 1).toFixed(2)}-${(reach * 0.6).toFixed(2)} ${(x + 2.2).toFixed(2)}-${reach.toFixed(2)}`, side)).join("");
  });
  return [
    { role: "wash", d: trace(outline, offset) },
    { role: "tint", d: `${bottom}Q${trace("9 0", upper)} ${start}Z` },
    { role: "edge", d: outline },
    { role: "vein", d: trace("M0 0Q8 0 14.6 0", (x, y) => [x, y + curl * x * x]) + veins.join("") },
  ];
}
const sprig = () => simple("5-5.4 10-5", 1.5, between(0.75, 1), 0);
const blade = () => simple("4-6.6 10.5-5", 1, between(0.8, 1.08), 4);
const oval = () => simple("4.5-6.8 12.5-5.6", 3, between(0.78, 1), 4);

// 掌状五裂：每裂先鼓出、近尖处一对小齿、收成长尖
function maple(): Shape {
  const heart = 5;
  const reach = 11;
  const lobes = [-104, -52, 0, 52, 104].map((angle, i) => ({ angle: angle + between(-5, 5), length: reach * [0.6, 0.9, 1, 0.9, 0.6][i] * between(0.93, 1) }));
  const polar = (angle: number, distance: number) => turned(1, angle, heart, 0)(distance, 0).map((value) => value.toFixed(2)).join(" ");
  let outline = `M${polar(180, 0.4)}`;
  lobes.forEach(({ angle, length }, i) => {
    const wide = length * 0.2;
    const at = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
    const lobe = `Q${at(length * 0.36, -wide * 0.95)} ${at(length * 0.62, -wide)}L${at(length * 0.66, -wide * 0.56)}Q${at(length * 0.84, -wide * 0.34)} ${at(length, 0)}Q${at(length * 0.84, wide * 0.34)} ${at(length * 0.66, wide * 0.56)}L${at(length * 0.62, wide)}Q${at(length * 0.36, wide * 0.95)} `;
    const end = i < lobes.length - 1 ? polar((angle + lobes[i + 1].angle) / 2, reach * 0.27) : polar(180, 0.4);
    outline += trace(lobe, turned(1, angle, heart, 0)).trimEnd() + ` ${end}`;
  });
  const shrink = turned(0.7, between(-6, 6), heart * 0.3 + 0.3, between(-0.5, 0.5));
  return [
    { role: "stalk", d: `M0 0Q${heart / 2} ${between(-1.2, 1.2).toFixed(1)} ${heart} 0` },
    { role: "wash", d: trace(`${outline}Z`, offset) },
    { role: "tint", d: trace(`${outline}Z`, shrink) },
    { role: "edge", d: `${outline}Z` },
    { role: "vein", d: lobes.map(({ angle, length }) => `M${polar(0, 0)}L${polar(angle, length * 0.82)}`).join("") },
  ];
}

// 点击时飘落的单片花瓣
export const PETAL_SHAPE: Shape = [
  { role: "wash", d: trace(PETAL, turned(6.4, 0, 8, 0)) },
  { role: "edge", d: trace(PETAL, turned(6.4, 0, 8, 0)) },
];

const variants = (count: number, shape: () => Shape) => Array.from({ length: count }, shape);
export const SHAPES: Record<Exclude<FoliageKind, "drift">, Shape[]> = {
  // 总开关关闭时的淡绿叶
  leaf: [
    [
      { role: "wash", d: "M0 0C4-5 11-6 16 0C11 6 4 5 0 0Z" },
      { role: "vein", d: "M0 0H12" },
    ],
  ],
  blossom: variants(9, blossom),
  bud: variants(3, bud),
  sprig: variants(4, sprig),
  blade: variants(7, blade),
  maple: variants(7, maple),
  oval: variants(5, oval),
};
