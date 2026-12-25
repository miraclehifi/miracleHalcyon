// 小猫的骨骼与行为（season-scenes.md"插画版"）：一张去底图铺在网格上，每个顶点按骨骼权重移动。
// 不碰页面与 WebGL，坐标都是素材像素（1224×680，脸朝左）。绘制见 kitten-view.ts
export const CAT = { width: 1224, height: 680 };
const COLS = 64;
const ROWS = 36;
const NECK = [405, 285];
const FACE = [215, 265];
const SEAT = [600, 392]; // 趴着的底边
const AWAKE_SECONDS = 3.4;
const NEAR = 520;
const STEP = 1 / 240; // 弹簧的步长；掉帧时多走几步，动作不变慢
const MAX_SECONDS = 0.25;

export type Point = [number, number];
type Random = () => number;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------- 网格与权重 ----------
export const mesh = (() => {
  const rest: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= ROWS; j++)
    for (let i = 0; i <= COLS; i++) {
      rest.push((i / COLS) * CAT.width, (j / ROWS) * CAT.height);
      uv.push(i / COLS, j / ROWS);
    }
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const a = j * (COLS + 1) + i;
      const c = a + COLS + 1;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  return { rest: new Float32Array(rest), uv: new Float32Array(uv), index: new Uint16Array(index) };
})();

// 头的轮廓（含左下的胡须）；轮廓外 75px 内逐渐过渡到身体
const HEAD: Point[] = [
  [-90, -90],
  [392, -90],
  [392, 90],
  [428, 190],
  [405, 290],
  [335, 345],
  [235, 380],
  [224, 480],
  [-90, 640],
];
function outsideHead(x: number, y: number): number {
  let best = Infinity;
  let within = false;
  for (let i = 0, j = HEAD.length - 1; i < HEAD.length; j = i++) {
    const [ax, ay] = HEAD[i];
    const [bx, by] = HEAD[j];
    const ex = bx - ax;
    const ey = by - ay;
    const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t));
    if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) within = !within;
  }
  return within ? 0 : best;
}

// 尾巴的中线，等距取样（Catmull-Rom）
const SPINE: Point[] = [
  [980, 205],
  [1040, 265],
  [1060, 370],
  [1050, 470],
  [1072, 550],
  [1125, 596],
  [1180, 578],
  [1192, 520],
];
const TAIL: Point[] = [];
for (let i = 0; i < SPINE.length - 1; i++)
  for (let k = 0; k < 7; k++) {
    const t = k / 7;
    const along = (c: 0 | 1) => {
      const at = (n: number) => SPINE[clamp(n, 0, SPINE.length - 1)][c];
      return 0.5 * (2 * at(i) + (at(i + 1) - at(i - 1)) * t + (2 * at(i - 1) - 5 * at(i) + 4 * at(i + 1) - at(i + 2)) * t * t + (3 * at(i) - at(i - 1) - 3 * at(i + 1) + at(i + 2)) * t ** 3);
    };
    TAIL.push([along(0), along(1)]);
  }
TAIL.push(SPINE[SPINE.length - 1]);

export function weightsAt(x: number, y: number) {
  const fx = (x - FACE[0]) / 185;
  const fy = (y - FACE[1]) / 165;
  const bx = (x - 660) / 300;
  const by = (y - 240) / 210;
  let near = 0;
  if (x > 940) for (let n = 1; n < TAIL.length; n++) if (Math.hypot(x - TAIL[n][0], y - TAIL[n][1]) < Math.hypot(x - TAIL[near][0], y - TAIL[near][1])) near = n;
  return {
    head: 1 - smooth(0, 75, outsideHead(x, y)),
    dome: Math.max(0, 1 - fx * fx - fy * fy),
    muzzle: Math.exp(-(((x - 235) / 70) ** 2 + ((y - 328) / 50) ** 2)),
    earL: smooth(0.05, 1, ((x - 135) * -0.957 + (y - 150) * -0.29) / 100) * smooth(290, 262, y) * smooth(120, 150, y),
    earR: smooth(0.05, 1, ((x - 265) * 0.28 + (y - 110) * -0.96) / 105) * smooth(240, 272, x) * smooth(405, 385, x),
    belly: Math.exp(-(bx * bx + by * by)),
    body: smooth(400, 330, y),
    paw: smooth(376, 400, x) * smooth(610, 570, x) * smooth(375, 520, y),
    hindFar: smooth(640, 690, x) * smooth(824, 818, x) * smooth(395, 500, y),
    hindNear: smooth(818, 824, x) * smooth(990, 960, x) * smooth(425, 520, y),
    tail: smooth(955, 1012, x),
    near, // 离得最近的尾巴取样点
  };
}

const turnAbout = (x: number, y: number, cx: number, cy: number, angle: number): Point => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
};

// ---------- 弹簧 ----------
const SPRINGS = {
  lift: [90, 15],
  turn: [110, 17],
  yaw: [110, 18],
  pitch: [110, 18],
  open: [260, 32],
  gazeX: [320, 34],
  gazeY: [320, 34],
  pupil: [60, 14],
  earL: [420, 17],
  earR: [420, 17],
  tail: [26, 3.4],
  curl: [60, 7],
  paw: [34, 2.6],
  hind: [40, 2.8],
  squash: [210, 13],
  pet: [40, 12],
} as const;
type Name = keyof typeof SPRINGS;
interface Spring {
  value: number;
  speed: number;
  goal: number;
  stiffness: number;
  damping: number;
}

export type Mood = "asleep" | "awake" | "petted";
export interface Kitten {
  positions: Float32Array; // 变形后的顶点
  update(seconds: number, pointer: Point | null, touch?: boolean): void;
  wake(at: Point): void;
  deform(): void;
  readonly mood: Mood;
  readonly calm: boolean; // 睡着且没人靠近：可以降低帧率
  readonly eyes: { open: number; gazeX: number; gazeY: number; pupil: number };
  sway(speed: number): void; // 身下枝条的转动速度（弧度每秒）：垂着的腿和尾巴跟着甩
}

export function createKitten(random: Random = Math.random): Kitten {
  const weights = Array.from({ length: mesh.rest.length / 2 }, (_, i) => weightsAt(mesh.rest[i * 2], mesh.rest[i * 2 + 1]));
  const positions = mesh.rest.slice();
  const springs = Object.fromEntries(Object.entries(SPRINGS).map(([name, [stiffness, damping]]) => [name, { value: 0, speed: 0, goal: 0, stiffness, damping }])) as Record<Name, Spring>;
  const list = Object.values(springs);
  const posed: [number, number, number][] = TAIL.map(([x, y]) => [x, y, 0]);
  const between = (low: number, high: number) => low + (high - low) * random();

  let clock = 0;
  let wokenAt = -Infinity;
  let blinkAt = -Infinity;
  let nextBlink = 0;
  let nextIdle = between(3, 7);
  let nextLook = 0;
  let moved = 0; // 最近来回移动了多少，决定是不是在抚摸
  let last: Point | null = null;
  let lookAt: Point | null = null; // 手指离开后仍看着点过的地方
  let near = false;
  let limbSpeed = 0;
  let pending: { at: number; run: () => void }[] = [];

  const awake = () => clock - wokenAt < AWAKE_SECONDS;
  const later = (seconds: number, run: () => void) => pending.push({ at: clock + seconds, run });
  const push = (name: Name, speed: number) => (springs[name].speed += speed);
  const twitch = (ear: "earL" | "earR", power: number) => {
    push(ear, 9 * power);
    later(0.13, () => push(ear, -7 * power));
    later(0.24, () => push(ear, 5 * power));
  };
  const flick = () => {
    push("curl", 7);
    later(0.35, () => push("curl", -9));
    later(0.8, () => push("curl", 5));
  };
  const dream = () => {
    for (let i = 0; i < 4; i++)
      later(i * 0.15, () => {
        push("paw", i % 2 ? -1.5 : 1.7);
        push("hind", i % 2 ? 1.1 : -1.1);
      });
    twitch("earL", 0.6);
  };
  const IDLES = [() => twitch(random() < 0.5 ? "earL" : "earR", between(0.8, 1.3)), flick, dream];

  // 目标：醒着看向目标，睡着时听动静、被摸时蹭手
  const aim = (pointer: Point | null, touch: boolean) => {
    const goal = (values: Partial<Record<Name, number>>) => {
      for (const name in values) springs[name as Name].goal = values[name as Name]!;
    };
    const target = pointer ?? (awake() ? lookAt : null);
    const dx = target ? target[0] - FACE[0] : 0;
    const dy = target ? target[1] - FACE[1] : 0;
    const away = target ? Math.hypot(dx, dy) : Infinity;
    const wasNear = near;
    near = pointer !== null && away < NEAR;
    const reach = touch ? 1.5 : 1; // 手指比鼠标粗
    const onHead = pointer !== null && ((pointer[0] - 235) / (230 * reach)) ** 2 + ((pointer[1] - 200) / (190 * reach)) ** 2 < 1;
    goal({ pet: onHead && moved > 0.15 ? 1 : 0 });
    const pet = springs.pet.value;

    if (awake()) {
      if (clock > nextLook) {
        nextLook = clock + between(0.05, 0.22);
        const range = Math.max(260, away);
        const far = target ? smooth(30, 260, away) : 0;
        const x = target ? (dx / range) * far : 0;
        const y = target ? (dy / range) * far : 0;
        goal({ gazeX: x, gazeY: y, yaw: x, pitch: y, turn: x * -0.035 + y * -0.05 });
      }
      const left = AWAKE_SECONDS - (clock - wokenAt);
      // 快睡着时眼皮先往下掉一次，再合上
      goal({ lift: 1, pupil: near ? 1 : 0.45, open: left < 0.35 ? 0.2 : left < 0.75 ? 0.75 : left < 1.15 ? 0.35 : 1 - pet * 0.55, earL: 0.1 - pet * 0.4, earR: 0.1 - pet * 0.4 });
      const blink = (clock - blinkAt) / 0.2;
      if (blink > 0 && blink < 1) {
        springs.open.value = Math.min(springs.open.value, Math.abs(blink * 2 - 1));
        springs.open.speed = 0;
      }
      if (clock > nextBlink && left > 1.4) {
        blinkAt = clock;
        nextBlink = clock + between(1.8, 4.5);
      }
    } else {
      const side = near ? clamp(dx / 260, -1, 1) : 0;
      const listen = near ? smooth(NEAR, 260, away) : 0;
      goal({
        lift: pet * 0.35,
        open: 0,
        gazeX: 0,
        gazeY: 0,
        pupil: 0.3,
        yaw: pet * clamp(dx / 200, -1, 1) * 0.7,
        pitch: pet * clamp(dy / 200, -1, 1) * 0.6,
        turn: pet * clamp(dx / 250, -1, 1) * 0.07,
        earL: listen * (0.16 + side * 0.3) - pet * 0.32,
        earR: listen * (0.12 + side * 0.34) - pet * 0.3,
      });
      if (near && !wasNear) flick();
      if (clock > nextIdle) {
        IDLES[Math.floor(random() * IDLES.length)]();
        nextIdle = clock + between(5, 12);
      }
    }
    goal({
      tail: Math.sin(clock * 0.9) * 0.06 + pet * Math.sin(clock * 2.6) * 0.12,
      curl: Math.sin(clock * 0.62 + 1) * 0.25 + pet * 0.5 + (awake() ? Math.sin(clock * 3.2) * 0.35 : 0),
    });
  };
  const step = (seconds: number) => {
    // 枝条晃动时，垂下来的腿和尾巴跟着甩
    push("paw", limbSpeed * seconds * 4.5);
    push("hind", limbSpeed * seconds * -3.8);
    push("tail", limbSpeed * seconds * 2.2);
    for (const spring of list) {
      spring.speed += ((spring.goal - spring.value) * spring.stiffness - spring.speed * spring.damping) * seconds;
      spring.value += spring.speed * seconds;
    }
    springs.open.value = clamp(springs.open.value, 0, 1.03);
  };

  return {
    positions,
    update(elapsed, pointer, touch = false) {
      const seconds = clamp(elapsed, 0, MAX_SECONDS);
      if (!seconds) return;
      moved = Math.max(0, moved - seconds * 1.6);
      if (pointer && last) moved = Math.min(1, moved + Math.hypot(pointer[0] - last[0], pointer[1] - last[1]) / 500);
      last = pointer;
      const steps = Math.ceil(seconds / STEP);
      for (let i = 0; i < steps; i++) {
        clock += seconds / steps;
        if (pending.some(({ at }) => at <= clock)) {
          const due = pending.filter(({ at }) => at <= clock);
          pending = pending.filter(({ at }) => at > clock);
          for (const { run } of due) run();
        }
        if (i % 4 === 0) aim(pointer, touch);
        step(seconds / steps);
      }
    },
    wake(at) {
      if (!awake()) {
        push("squash", 5);
        push("paw", 1.4);
        push("hind", -1.1);
        push("tail", 0.7);
        twitch("earL", 1.2);
        twitch("earR", 1.2);
        blinkAt = -Infinity;
        nextBlink = clock + 1.5;
      }
      lookAt = at;
      nextLook = 0;
      wokenAt = clock;
    },
    deform() {
      const { lift, turn, yaw, pitch, earL, earR, tail, curl, paw, hind, squash, pet } = Object.fromEntries(Object.entries(springs).map(([name, { value }]) => [name, value])) as Record<Name, number>;
      const breath = clock ? (Math.sin(clock * 1.75) + 0.25 * Math.sin(clock * 3.5 + 0.6)) * 0.5 + 0.5 : 0;
      const purr = Math.sin(clock * 150) * 0.7 * smooth(0.4, 0.9, pet);
      // 尾巴：沿中线一节一节累加转角
      let [tipX, tipY] = TAIL[0];
      for (let n = 1; n < TAIL.length; n++) {
        const t = n / (TAIL.length - 1);
        const wave = clock ? Math.sin(clock * 1.15 - t * 3.2) * 0.07 * t : 0;
        const angle = tail * (0.35 + t * 0.9) + curl * 0.42 * smooth(0.35, 1, t) + wave;
        const [x, y] = turnAbout(TAIL[n][0] - TAIL[n - 1][0], TAIL[n][1] - TAIL[n - 1][1], 0, 0, angle);
        tipX += x;
        tipY += y;
        posed[n] = [tipX, tipY, angle];
      }
      for (let i = 0; i < weights.length; i++) {
        const w = weights[i];
        let x = mesh.rest[i * 2];
        let y = mesh.rest[i * 2 + 1];
        if (w.earL) [x, y] = turnAbout(x, y, 118, 212, earL * w.earL);
        if (w.earR) [x, y] = turnAbout(x, y, 325, 128, earR * w.earR);
        if (w.head) {
          // 假立体：脸中间位移大、口鼻更大，耳朵反向
          const deep = w.dome * 13 + w.muzzle * 9 - (w.earL + w.earR) * 6;
          x += w.head * yaw * deep;
          y += w.head * pitch * deep * 0.8;
          [x, y] = turnAbout(x, y, NECK[0], NECK[1], (lift * 0.105 + turn + breath * 0.006) * w.head);
          x += w.head * (lift * 2 + purr);
          y -= w.head * lift * 5;
        }
        if (w.tail) {
          const [ox, oy] = TAIL[w.near];
          const [nx, ny, angle] = posed[w.near];
          const [ex, ey] = turnAbout(x - ox, y - oy, 0, 0, angle);
          x += w.tail * (nx + ex - x);
          y += w.tail * (ny + ey - y);
        }
        if (w.paw) [x, y] = turnAbout(x, y, 482, 385, paw * 0.5 * w.paw);
        if (w.hindFar) [x, y] = turnAbout(x, y, 745, 395, hind * 0.55 * w.hindFar);
        if (w.hindNear) [x, y] = turnAbout(x, y, 880, 415, hind * 0.4 * w.hindNear);
        // 呼吸：以趴着的底边为准向上鼓
        const rise = w.body * (w.belly * breath * 0.042 + squash * 0.09);
        positions[i * 2] = x + (x - 650) * w.belly * breath * 0.008;
        positions[i * 2 + 1] = y - (SEAT[1] - y) * rise;
      }
    },
    get mood() {
      return springs.pet.goal ? "petted" : awake() ? "awake" : "asleep";
    },
    get calm() {
      return !awake() && !near && !pending.length && springs.pet.value < 0.02;
    },
    get eyes() {
      return { open: springs.open.value, gazeX: springs.gazeX.value, gazeY: springs.gazeY.value, pupil: springs.pupil.value };
    },
    sway(speed) {
      limbSpeed = clamp(speed, -3, 3);
    },
  };
}
