// 灯泡堆叠的物理模拟（reader-post-list.md"两侧灯泡"）：只算位置，不碰 DOM；由 falling-bulbs.ts 按需动态加载
// 坐标：左墙 x = 0，右墙 x = width，地面 y = 0，向上为负
import Matter from "matter-js";

const { Bodies, Body, Composite, Engine, Sleeping, Vertices } = Matter;

const STEP = 1000 / 60;
const DROP_EVERY = 10; // 相邻两次投放至少间隔的步数
const MAX_QUIET_STEPS = 600; // 最后一次投放或弹起后仍有灯泡微微晃动时，到点直接视为落定，避免一直占用动画帧
const TOSS_AGAIN = 60; // 同一个灯泡两次弹起至少间隔的步数，避免连续滚动时越飞越高
const HALF = { width: 23, height: 39 }; // 图形 46×78 的一半

// 刚体外形（图形左上角为原点）：玻璃是圆，颈部、灯头、触点是三段凸多边形
const NECK = [
  [4.9, 37.6],
  [41.1, 37.6],
  [34.5, 57.8],
  [11.5, 57.8],
];
const BASE = [
  [12.9, 57.2],
  [33.1, 57.2],
  [33.1, 72.5],
  [12.9, 72.5],
];
const TIP = [
  [13.9, 72.1],
  [32.1, 72.1],
  [26.8, 78],
  [19.2, 78],
];

export interface BulbState {
  x: number; // 图形中心
  y: number;
  angle: number; // 弧度，顺时针为正
}

export interface Pile {
  readonly bulbs: BulbState[];
  readonly bodies: readonly Matter.Body[];
  readonly settled: boolean;
  drop(height: number): void; // 从地面以上 height 处再往上投放一个
  toss(): void; // 把落在堆里的灯泡弹起，让它们重新落下；还在空中的不动
  step(): void;
  request(total: number): void; // 累计要投放到 total 个，由 advance 按间隔投放
  advance(height: number): void; // 走一步，需要时投放
  settle(total: number, height: number): void; // 不播放过程，直接算到落定
}

function polygon(points: number[][]): Matter.Body {
  const vertices = points.map(([x, y]) => ({ x, y }));
  const center = Vertices.centre(vertices as Matter.Vector[] as Matter.Vertex[]);
  return Bodies.fromVertices(center.x, center.y, [vertices]);
}

export function createPile(width: number, random: () => number = Math.random): Pile {
  const engine = Engine.create({ enableSleeping: true, positionIterations: 12, velocityIterations: 8 });
  const thick = 200;
  const tall = 8000;
  Composite.add(engine.world, [
    Bodies.rectangle(width / 2, thick / 2, width + thick * 2, thick, { isStatic: true, friction: 0.8 }),
    Bodies.rectangle(-thick / 2, thick - tall / 2, thick, tall, { isStatic: true, friction: 0.1 }),
    Bodies.rectangle(width + thick / 2, thick - tall / 2, thick, tall, { isStatic: true, friction: 0.1 }),
  ]);

  const bodies: Matter.Body[] = [];
  let toCenter = { x: 0, y: 0 }; // 质心 → 图形中心（未旋转时）；每个灯泡外形相同
  let requested = 0;
  let sinceDrop = DROP_EVERY;
  let quiet = 0; // 距上次投放或弹起的步数
  let clock = 0;
  const tossedAt = new Map<Matter.Body, number>();

  const pile: Pile = {
    bodies,
    get bulbs() {
      return bodies.map(({ position, angle }) => {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return {
          x: position.x + toCenter.x * cos - toCenter.y * sin,
          y: position.y + toCenter.x * sin + toCenter.y * cos,
          angle,
        };
      });
    },
    get settled() {
      if (bodies.length < requested) return false;
      return quiet >= MAX_QUIET_STEPS || bodies.every((body) => body.isSleeping);
    },
    drop(height) {
      const parts = [Bodies.circle(23, 23.3, 23.1), polygon(NECK), polygon(BASE), polygon(TIP)];
      const body = Body.create({ parts, restitution: 0.25, friction: 0.5, frictionAir: 0.008 });
      toCenter = { x: HALF.width - body.position.x, y: HALF.height - body.position.y };
      const margin = 42;
      Body.setPosition(body, { x: margin + random() * (width - margin * 2), y: -height - 60 - random() * 60 });
      Body.setAngle(body, (random() - 0.5) * 5);
      Body.setAngularVelocity(body, (random() - 0.5) * 0.12);
      bodies.push(body);
      Composite.add(engine.world, body);
      requested = Math.max(requested, bodies.length);
      sinceDrop = 0;
      quiet = 0;
    },
    toss() {
      for (const body of bodies) {
        if (body.speed > 3 || clock - (tossedAt.get(body) ?? -TOSS_AGAIN) < TOSS_AGAIN) continue;
        Sleeping.set(body, false);
        Body.setVelocity(body, { x: (random() - 0.5) * 3, y: -6 - random() * 6 });
        Body.setAngularVelocity(body, (random() - 0.5) * 0.16);
        tossedAt.set(body, clock);
        quiet = 0;
      }
    },
    step() {
      Engine.update(engine, STEP);
      sinceDrop++;
      quiet++;
      clock++;
    },
    request(total) {
      requested = Math.max(requested, total);
    },
    advance(height) {
      if (bodies.length < requested && sinceDrop >= DROP_EVERY) pile.drop(height);
      pile.step();
    },
    settle(total, height) {
      pile.request(total);
      while (!pile.settled) pile.advance(height);
      bodies.forEach((body) => Sleeping.set(body, true));
    },
  };
  return pile;
}
