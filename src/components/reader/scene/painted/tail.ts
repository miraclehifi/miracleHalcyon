// 07 雷雨的猫（season-scenes.md"插画版"）：躲在叶子后面，只露出尾巴。尾巴沿中线逐节弯：慢慢摆，隔一会儿甩一下尖，有人靠近就卷起来，点一下猛地一甩。
// 原画坐标为 kitten-tail-full.png（662×629）；素材由 references/season-paint/summer/moods.mjs 导出，盖在根部的叶子取自设计稿
import type { Point } from "./kitten-rig";
import { clamp, settle, smooth, spring, type Seat } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

export const TAIL_SEAT: Point = [1306, 289]; // 所在的枝条
const SIZE = 170 / 662;
const ORIGIN: Point = [1232, 226]; // 原画左上角在稿中的位置
const COVER = [1248, 204, 116, 134];
const NEAR = 46;
// 尾巴的中线，根部在前
const LINE: Point[] = [[322, 165], [365, 188], [412, 212], [452, 246], [482, 290], [500, 340], [505, 392], [499, 444], [492, 492], [496, 536], [517, 572], [552, 590], [590, 586], [617, 562], [628, 530], [624, 508]];

export interface Tail {
  readonly puppet: Puppet;
  readonly mood: "swaying" | "flicking";
  readonly tip: Point; // 尾巴尖此刻在稿中的位置
  step(seconds: number, seat: Seat, pointer: Point | null): void;
  tap(): void;
}

export function createTail(random: () => number = Math.random): Tail {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet([514, 338], [
    { from: [0, 0, 278, 338], art: [214, 84, 448, 545], cols: 15, rows: 19 },
    { from: [282, 0, 232, 268], art: COVER, cols: 3, rows: 3 },
  ]);
  const last = LINE.length - 1;
  const turn = LINE.map(() => 0);
  const now = LINE.map(([x, y]): Point => [x, y]);
  const sway = spring(0.8, 0.22);
  const curl = spring(2.1, 0.3); // 尖上那一段
  const leaves = spring(1.9, 0.16);
  const springs = [sway, curl, leaves];
  let clock = random() * 10;
  let flickAt = clock + between(3, 6);
  let busyUntil = 0;
  const tip: Point = [0, 0];

  // 原画上的每一点挂在中线的哪里，只算一次
  const hooks = new Map<number, [number, number]>();
  const hook = (x: number, y: number) => {
    const key = Math.round(x * 8) * 100000 + Math.round(y * 8);
    let found = hooks.get(key);
    if (!found) {
      let best = Infinity;
      found = [0, 0];
      for (let i = 0; i < last; i++) {
        const [ax, ay] = LINE[i];
        const ex = LINE[i + 1][0] - ax;
        const ey = LINE[i + 1][1] - ay;
        const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
        const away = Math.hypot(x - ax - ex * t, y - ay - ey * t);
        if (away < best) {
          best = away;
          found = [i, t];
        }
      }
      hooks.set(key, found);
    }
    return found;
  };
  const bent = (x: number, y: number): Point => {
    const [i, t] = hook(x, y);
    const a = turn[i] + (turn[i + 1] - turn[i]) * t;
    const rx = LINE[i][0] + (LINE[i + 1][0] - LINE[i][0]) * t;
    const ry = LINE[i][1] + (LINE[i + 1][1] - LINE[i][1]) * t;
    const nx = now[i][0] + (now[i + 1][0] - now[i][0]) * t;
    const ny = now[i][1] + (now[i + 1][1] - now[i][1]) * t;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [nx + (x - rx) * c - (y - ry) * s, ny + (x - rx) * s + (y - ry) * c];
  };

  return {
    puppet,
    get mood() {
      return clock < busyUntil ? "flicking" : "swaying";
    },
    tip,
    tap() {
      sway.speed -= 2.6;
      curl.speed -= 13;
      leaves.speed += 1.6;
      busyUntil = clock + 1.4;
      flickAt = clock + between(5, 12);
    },
    step(seconds, seat, pointer) {
      clock += seconds;
      if (clock > flickAt) {
        curl.speed += between(6, 10) * (random() < 0.5 ? -1 : 1);
        busyUntil = clock + 0.8;
        flickAt = clock + between(5, 12);
      }
      const near = pointer ? Math.min(...now.slice(4).map(([x, y]) => Math.hypot(ORIGIN[0] + x * SIZE - pointer[0], ORIGIN[1] + y * SIZE - pointer[1]))) : Infinity;
      curl.goal = near < NEAR ? -0.75 : 0; // 往里卷，躲开手
      sway.goal = 0.085 * Math.sin(clock * 0.85) + 0.03 * Math.sin(clock * 1.9 + 1);
      sway.speed -= seat.speed * seconds * 6; // 枝条一沉，尾巴跟着甩
      settle(springs, seconds);

      for (let i = 0; i <= last; i++) {
        const u = i / last;
        const free = smooth(0.06, 0.4, u); // 根部藏在叶子后面，不动
        turn[i] = free * (sway.value * (0.5 + 0.9 * u) + 0.07 * Math.sin(clock * 1.25 - u * 3.4) * u) + curl.value * smooth(0.5, 1, u);
        if (!i) continue;
        const c = Math.cos(turn[i]);
        const s = Math.sin(turn[i]);
        const dx = LINE[i][0] - LINE[i - 1][0];
        const dy = LINE[i][1] - LINE[i - 1][1];
        now[i] = [now[i - 1][0] + dx * c - dy * s, now[i - 1][1] + dx * s + dy * c];
      }
      const c = Math.cos(seat.angle);
      const s = Math.sin(seat.angle);
      const place = (x: number, y: number): Point => {
        const dx = x - TAIL_SEAT[0];
        const dy = y - TAIL_SEAT[1];
        return [seat.x + dx * c - dy * s, seat.y + dx * s + dy * c];
      };
      puppet.pose(0, (x, y) => {
        const [bx, by] = bent(x, y);
        return place(ORIGIN[0] + bx * SIZE, ORIGIN[1] + by * SIZE);
      });
      const flutter = leaves.value * 0.12 + 0.022 * Math.sin(clock * 1.6) + 0.014 * Math.sin(clock * 3.7);
      puppet.pose(1, (x, y) => {
        const loose = (Math.hypot(x - 1306, y - 272) / 70) * flutter; // 离叶簇中心越远晃得越多
        return place(x - (y - 272) * loose, y + (x - 1306) * loose);
      });
      [tip[0], tip[1]] = place(ORIGIN[0] + now[last][0] * SIZE, ORIGIN[1] + now[last][1] * SIZE);
    },
  };
}
