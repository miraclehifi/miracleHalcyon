// 16 种组合各用哪些元素（season-scenes.md"16 种组合"）。数量按 1600 宽
import type { Season, Weather } from "../../../../lib/reader/ambience";
import type { Scheme } from "../../../../lib/reader/theme-toggle";

export interface RainStyle {
  count: number;
  speed: number; // px/s
  length: number;
  width: number;
  slant: number; // 每下落 1px 横移多少
  alpha: number;
  surge: number; // 0–1，一阵大一阵小的幅度
  splash: number; // 落地溅起水花的概率，其余为涟漪
}
export interface Recipe {
  rain?: RainStyle;
  snow?: { count: number; speed: number; size: number };
  flutter?: { count: number; fall: number; size: number; gap: number }; // 花瓣、落叶；gap 为两次之间最多隔几秒
  litter?: "float" | "pile"; // 底部：浮着的花瓣、积叶
  dapple?: number; // 光影深浅
  stars?: number;
  moon?: boolean;
  fireflies?: number;
  lightning?: boolean;
  wind?: boolean;
  cover?: { level: number; seconds: number }; // 积雪厚度 0–1，以及从无到有的时间
  drip?: boolean;
}

export const RECIPES: Record<`${Season}-${Weather}-${Scheme}`, Recipe> = {
  "spring-clear-light": { flutter: { count: 15, fall: 44, size: 13, gap: 2 }, dapple: 0.2 },
  "spring-clear-dark": { flutter: { count: 12, fall: 21, size: 14, gap: 3 } },
  "spring-overcast-light": {
    rain: { count: 260, speed: 720, length: 26, width: 1, slant: -0.24, alpha: 0.9, surge: 0, splash: 0 },
    flutter: { count: 3, fall: 70, size: 12, gap: 5 },
    litter: "float",
  },
  "spring-overcast-dark": { rain: { count: 330, speed: 660, length: 30, width: 1.2, slant: -0.2, alpha: 0.95, surge: 0, splash: 0 }, litter: "float" },
  "summer-clear-light": { dapple: 0.24 },
  "summer-clear-dark": { stars: 34, fireflies: 18 },
  "summer-overcast-light": { rain: { count: 330, speed: 1350, length: 60, width: 1.8, slant: -0.05, alpha: 0.85, surge: 0.75, splash: 0.7 } },
  "summer-overcast-dark": {
    rain: { count: 360, speed: 1250, length: 44, width: 1.4, slant: -0.1, alpha: 0.9, surge: 0.25, splash: 0.6 },
    lightning: true,
  },
  "autumn-clear-light": { flutter: { count: 4, fall: 46, size: 24, gap: 14 }, dapple: 0.25 },
  "autumn-clear-dark": { flutter: { count: 2, fall: 34, size: 22, gap: 12 }, moon: true },
  "autumn-overcast-light": { flutter: { count: 15, fall: 52, size: 23, gap: 4 }, wind: true },
  "autumn-overcast-dark": {
    rain: { count: 150, speed: 620, length: 25, width: 1.1, slant: -0.14, alpha: 0.9, surge: 0, splash: 0.15 },
    flutter: { count: 4, fall: 62, size: 25, gap: 8 },
    litter: "pile",
  },
  "winter-clear-light": { cover: { level: 0.5, seconds: 1.4 }, dapple: 0.32, drip: true },
  "winter-clear-dark": { stars: 170, cover: { level: 0.2, seconds: 1.4 } },
  "winter-overcast-light": { snow: { count: 190, speed: 46, size: 2.7 }, cover: { level: 0.9, seconds: 45 } },
  "winter-overcast-dark": { snow: { count: 330, speed: 34, size: 4 }, cover: { level: 1, seconds: 45 } },
};
