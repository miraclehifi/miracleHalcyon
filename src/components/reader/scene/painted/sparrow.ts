// 01 春日的麻雀（season-scenes.md"插画版"）：停在枝头，呼吸、眨眼、歪头看人；受惊压低身子飞走，6–10 秒后飞回来。
// 不碰页面与 WebGL。原画坐标为 sparrow-full.png（782×688），素材与各块位置由 references/season-paint/spring/sparrow.mjs 导出
import type { Point } from "./kitten-rig";
import { clamp, settle, smooth, spring, turned, type Seat } from "./motion";
import { createPuppet, type Puppet } from "./puppet";

const SHEET = [644, 369];
const ART = [0, 0, 782, 688];
const WING = [250, 200, 380, 204];
const SIZE = 101 / 782; // 稿中 101 像素宽
const FEET: Point = [290, 672];
const HEAD: Point = [160, 150];
const NECK: Point = [225, 255];
const RUMP: Point = [560, 362];
const SHOULDER: Point = [262, 246];
const WING_ANGLE = Math.atan2(390 - 246, 626 - 262);
const WING_LENGTH = Math.hypot(390 - 246, 626 - 262);
const BELLY = 575; // 肚子下沿，往下是腿
const FLAP = 11.5; // 每秒扇几下
const NEAR = 170; // 鼠标这么近就警觉
const CROUCH = 0.16;
const LANDING = 0.95;

export interface Sparrow {
  readonly puppet: Puppet;
  readonly mood: "perched" | "leaving" | "away" | "coming";
  readonly calm: boolean; // 只有呼吸，可以画得慢些
  step(seconds: number, seat: Seat, pointer: Point | null, ceiling: number): "left" | "landed" | null; // 返回这一刻发生的事
  startle(): boolean; // 已经不在时返回 false
}

export function createSparrow(random: () => number = Math.random): Sparrow {
  const between = (low: number, high: number) => low + (high - low) * random();
  const puppet = createPuppet(SHEET, [
    { from: [230, 286, 160, 28], art: [0, 0, 160, 28], cols: 1, rows: 1 }, // 枝上的影子
    { from: [0, 286, 155, 83], art: WING, cols: 1, rows: 1 }, // 远侧翅膀
    { from: [0, 0, 320, 282], art: ART, cols: 20, rows: 18 },
    { from: [324, 0, 320, 282], art: ART, cols: 12, rows: 10 },
    { from: [170, 286, 43, 41], art: [100, 108, 104, 100], cols: 2, rows: 2 }, // 眼皮
    { from: [0, 286, 155, 83], art: WING, cols: 1, rows: 1 }, // 近侧翅膀，后两张是残影
    { from: [0, 286, 155, 83], art: WING, cols: 1, rows: 1 },
    { from: [0, 286, 155, 83], art: WING, cols: 1, rows: 1 },
  ]);
  const head = spring(5.5, 0.62); // 鸟转头又快又干脆
  const nod = spring(4.5, 0.7);
  const tail = spring(4.2, 0.32);
  const squat = spring(5, 0.5);
  const puff = spring(2.2, 0.75);
  const springs = [head, nod, tail, squat, puff];

  let mood: Sparrow["mood"] = "perched";
  let clock = random() * 10;
  let since = 0; // 进入当前状态多久
  let back = 0; // 多久后回来
  let blinkAt = clock + 1.5;
  let blink = 1; // 眨眼进行到哪，1 为睁开
  let actAt = clock + between(2.5, 5);
  let settleAt = 0; // 小动作做完的时间
  let shake = 0;
  let hop = 1;
  let flap = 0;
  let start: Point = [0, 0];

  const act = () => {
    const pick = random();
    settleAt = clock + between(0.9, 1.8);
    if (pick < 0.36) {
      head.goal = between(0.16, 0.26) * (random() < 0.6 ? 1 : -1); // 歪头
    } else if (pick < 0.56) {
      nod.goal = 1; // 低头啄一下枝条
      settleAt = clock + 0.28;
    } else if (pick < 0.74) {
      puff.goal = 1; // 蓬起羽毛抖一抖
      shake = 1;
      settleAt = clock + 1.1;
    } else if (pick < 0.88) hop = 0;
    else tail.speed += 7;
  };

  // 停着时各部位怎么动
  const perched = (seat: Seat) => {
    const breath = Math.sin(clock * 2.6);
    const wide = 1 + 0.009 * breath + 0.05 * puff.value;
    const tall = 1 + 0.012 * breath + 0.035 * puff.value - 0.16 * squat.value;
    const lift = hop < 1 ? Math.sin(hop * Math.PI) * 14 : 0;
    const quiver = shake > 0 ? Math.sin(clock * 62) * 0.05 * smooth(0, 0.35, shake) : 0;
    const sink = squat.value * 42;
    const lean = quiver * 0.6 + seat.speed * 0.02;
    const c = Math.cos(seat.angle);
    const s = Math.sin(seat.angle);
    return (x: number, y: number): Point => {
      const onHead = 1 - smooth(140, 262, Math.hypot(x - HEAD[0], y - HEAD[1]));
      const onTail = smooth(566, 640, x) * smooth(300, 330, y);
      if (onHead) {
        [x, y] = turned(x, y, NECK, (head.value - nod.value * 0.34 + quiver) * onHead);
        y += nod.value * 34 * onHead;
        x -= nod.value * 22 * onHead;
      }
      if (onTail) [x, y] = turned(x, y, RUMP, (tail.value * 0.3 - seat.speed * 0.05) * onTail);
      const off = 1 - smooth(BELLY - 20, FEET[1] - 14, y); // 脚抓着枝条不动
      const cx = FEET[0] + 40;
      x += (x - cx) * (wide - 1) * off;
      y = y < BELLY ? BELLY - (BELLY - y) * tall : y;
      y += sink * off;
      if (off) [x, y] = turned(x, y, FEET, lean * off);
      const dx = (x - FEET[0]) * SIZE;
      const dy = (y - FEET[1]) * SIZE - lift;
      return [seat.x + dx * c - dy * s, seat.y + dx * s + dy * c];
    };
  };

  // 飞的时候：身子放平拉长，翅膀绕肩扇。at 为身体中心，tilt 为抬头的角度
  const MIDDLE: Point = [330, 340];
  const flying = (at: Point, tilt: number, alpha: number) => {
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    const bob = -Math.sin(flap * 2 * Math.PI + 0.9) * 16; // 扇下去时身子抬一点
    const put = (x: number, y: number): Point => {
      const dx = (x - MIDDLE[0]) * SIZE * 1.1;
      const dy = (y - MIDDLE[1] - bob) * SIZE * 0.86;
      return [at[0] + dx * c - dy * s, at[1] + dx * s + dy * c];
    };
    // 翅膀：翅尖上下划，划到中间时朝着人，看着短
    const wing = (phase: number, shoulder: Point) => {
      const beat = Math.sin(phase * 2 * Math.PI);
      const tipX = 150 + 60 * beat;
      const tipY = beat > 0 ? -520 * beat : -330 * beat;
      const angle = Math.atan2(tipY, tipX) - WING_ANGLE;
      const long = Math.max(0.42, Math.hypot(tipX, tipY) / WING_LENGTH);
      const broad = 1.55 - 0.35 * Math.abs(beat);
      const [ac, as] = [Math.cos(WING_ANGLE), Math.sin(WING_ANGLE)];
      return (x: number, y: number): Point => {
        const dx = x - SHOULDER[0];
        const dy = y - SHOULDER[1];
        const u = (dx * ac + dy * as) * long;
        const v = (dy * ac - dx * as) * broad * (beat > 0 ? 1 : 0.8);
        const [wx, wy] = [u * ac - v * as, u * as + v * ac];
        return put(shoulder[0] + wx * Math.cos(angle) - wy * Math.sin(angle), shoulder[1] + wx * Math.sin(angle) + wy * Math.cos(angle));
      };
    };
    puppet.pose(1, wing(flap + 0.05, [330, 222]), 0.72, alpha);
    puppet.pose(3, put, 1, alpha);
    puppet.pose(5, wing(flap - 0.11, SHOULDER), 1, alpha * 0.2);
    puppet.pose(6, wing(flap - 0.055, SHOULDER), 1, alpha * 0.42);
    puppet.pose(7, wing(flap, SHOULDER), 1, alpha * 0.92);
  };

  const enter = (next: Sparrow["mood"]) => {
    mood = next;
    since = 0;
  };
  const draw = (seat: Seat, ceiling: number) => {
    for (let i = 0; i < 8; i++) puppet.pose(i, null);
    const shadow = (alpha: number) => {
      const c = Math.cos(seat.angle);
      const s = Math.sin(seat.angle);
      puppet.pose(0, (x, y) => { const dx = (x - 80) * 0.44 + 4; const dy = (y - 14) * 0.42 + 5; return [seat.x + dx * c - dy * s, seat.y + dx * s + dy * c]; }, 1, alpha);
    };
    if (mood === "perched" || (mood === "leaving" && since < CROUCH)) {
      const shape = perched(seat);
      shadow(hop < 1 ? 1 - 0.5 * Math.sin(hop * Math.PI) : 1);
      puppet.pose(2, shape);
      if (blink < 1) puppet.pose(4, shape, 1, smooth(0, 0.3, blink) * (1 - smooth(0.7, 1, blink)));
      return;
    }
    if (mood === "leaving") {
      // 往左上方跃起，越飞越快，从画面上方出去
      const t = since - CROUCH;
      const at: Point = [start[0] - 150 * t - 175 * t * t, start[1] - 210 * t - 260 * t * t];
      flying(at, 0.34 - 0.12 * smooth(0, 0.4, t), 1 - smooth(ceiling + 70, ceiling + 10, at[1]));
      shadow(1 - smooth(0, 0.15, t));
      return;
    }
    if (mood === "coming") {
      // 从右上方斜着飞来，快到时抬起身子收速
      const t = clamp(since / LANDING, 0, 1);
      const left = (1 - t) ** 1.7;
      const at: Point = [seat.x + 5 + 190 * left, seat.y - 42 - 235 * left + 26 * Math.sin(t * Math.PI)];
      flying(at, -0.1 + 0.5 * smooth(0.45, 0.95, t), smooth(ceiling - 10, ceiling + 50, at[1]));
      shadow(smooth(0.75, 1, t));
    }
  };

  return {
    puppet,
    get mood() {
      return mood;
    },
    get calm() {
      return mood === "away" || (mood === "perched" && hop >= 1 && blink >= 1 && !shake && springs.every(({ value, speed, goal }) => Math.abs(speed) < 0.12 && Math.abs(goal - value) < 0.02));
    },
    startle() {
      if (mood !== "perched") return false;
      enter("leaving");
      squat.goal = 1;
      head.goal = nod.goal = puff.goal = 0;
      return true;
    },
    step(seconds, seat, pointer, ceiling) {
      clock += seconds;
      since += seconds;
      flap += seconds * FLAP;
      let event: "left" | "landed" | null = null;
      if (mood === "perched") {
        const away = pointer ? Math.hypot(pointer[0] - seat.x, pointer[1] - (seat.y - 45)) : Infinity;
        const wary = away < NEAR;
        squat.goal = wary ? 0.55 : 0; // 有人靠近就压低身子盯着看
        if (clock > settleAt) {
          nod.goal = puff.goal = 0;
          head.goal = pointer && away < 520 ? clamp(((pointer[1] - (seat.y - 70)) / 300) * (pointer[0] < seat.x ? -1 : 1), -0.2, 0.2) : 0;
        }
        if (clock > actAt) {
          if (!wary) act();
          actAt = clock + between(5, 12);
        }
        if (clock > blinkAt) {
          blink = 0;
          blinkAt = clock + (random() < 0.2 ? 0.3 : between(2.2, 5.5));
        }
      } else if (mood === "leaving" && since >= CROUCH) {
        if (since - seconds < CROUCH) {
          start = [seat.x + 5, seat.y - 42];
          flap = 0.05;
          event = "left";
        } else if (since > CROUCH + 1.6) {
          enter("away");
          back = between(6, 10) - 1.6 - LANDING;
        }
      } else if (mood === "away" && since > back) enter("coming");
      else if (mood === "coming" && since > LANDING) {
        enter("perched");
        squat.goal = 0;
        squat.value = 0.9;
        squat.speed = 0;
        tail.speed = -9;
        actAt = clock + between(3, 6);
        event = "landed";
      }
      blink = Math.min(1, blink + seconds / 0.16);
      hop = Math.min(1, hop + seconds / 0.26);
      shake = Math.max(0, shake - seconds / 0.8);
      settle(springs, seconds);
      draw(seat, ceiling);
      return event;
    },
  };
}
