import { describe, expect, it, vi } from "vitest";
import { createFireflies } from "../../../src/components/reader/scene/painted/fireflies";
import type { Bench } from "../../../src/components/reader/scene/painted/painter";
import { createShadow, RETURN } from "../../../src/components/reader/scene/painted/shadow";
import { createStorm, STORM, THUNDER } from "../../../src/components/reader/scene/painted/storm";
import { createTail, TAIL_SEAT } from "../../../src/components/reader/scene/painted/tail";

// 夏季三种插画版的行为（season-scenes.md"插画版"，US-11 BH-07）
const STEP = 1 / 60;
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (seconds: number, step: (seconds: number, passed: number) => void) => {
  for (let i = 1; i <= Math.round(seconds / STEP); i++) step(STEP, i * STEP);
};
const around = { width: 1440, height: 819, ratio: 1, lamp: { x: 0, y: 0, strength: 0 }, text: [{ left: 420, top: 160, right: 1000, bottom: 550 }] };
const seat = (x: number, y = 289) => ({ x, y, angle: 0, speed: 0 });

describe("萤火虫", () => {
  const right = { x: 0, y: 0, scale: 1 };
  it("一明一灭；点一下散开，过几秒聚回", () => {
    const swarm = createFireflies(seeded());
    const spread = () => swarm.flies.reduce((sum, { x, y }) => sum + Math.hypot(x - 700, y - 640), 0) / swarm.flies.length;
    const seen: number[] = [];
    run(8, (s) => {
      swarm.step(s, around, right);
      seen.push(swarm.flies[3].bright);
    });
    expect(Math.min(...seen)).toBeLessThan(0.2);
    expect(Math.max(...seen)).toBeGreaterThan(0.8);
    const before = spread();
    swarm.tap(700, 640);
    run(0.8, (s) => swarm.step(s, around, right));
    expect(spread()).toBeGreaterThan(before + 40);
    run(9, (s) => swarm.step(s, around, right));
    expect(Math.abs(spread() - before)).toBeLessThan(25);
  });

  it("飞到文字上时变淡", () => {
    const swarm = createFireflies(seeded());
    const all = { ...around, text: [{ left: -200, top: -200, right: 1700, bottom: 1100 }] };
    run(6, (s) => {
      swarm.step(s, all, right);
      expect(Math.max(...swarm.flies.map(({ bright }) => bright))).toBeLessThanOrEqual(0.15);
    });
  });
});

describe("雷雨与远雷", () => {
  const gl = new Proxy({}, { get: () => () => ({}) }) as WebGL2RenderingContext;
  const bench = { gl, link: () => ({ program: {}, at: {} }), vertexArray: () => ({}), attribute: () => ({}), quads: vi.fn() } as unknown as Bench;
  const watch = (look: typeof THUNDER) => {
    const storm = createStorm(bench, look, seeded(3));
    const starts: number[] = [];
    let peak = 0;
    let was = 0;
    let jump = 0;
    run(150, (s, passed) => {
      storm.step(s, around, { x: 1330, y: 300, scale: 1 });
      if (storm.flash && !was) starts.push(passed);
      jump = Math.max(jump, Math.abs(storm.flash - was));
      was = storm.flash;
      peak = Math.max(peak, was);
      if (was) expect(storm.glare).toMatchObject({ x: 1330, y: 300, radius: 430 });
    });
    return { starts, peak, jump };
  };
  it("08 的闪电最高 35%、渐亮渐灭、至少隔 20 秒", () => {
    const { starts, peak, jump } = watch(THUNDER);
    expect(starts.length).toBeGreaterThan(2);
    starts.slice(1).forEach((at, i) => expect(at - starts[i]).toBeGreaterThanOrEqual(20));
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(0.35);
    expect(jump).toBeLessThan(0.05);
  });
  it("07 白天不闪", () => expect(watch(STORM).starts).toEqual([]));
});

describe("小影子", () => {
  const shown = ({ puppet }: ReturnType<typeof createShadow>) => {
    puppet.write();
    return Math.max(...puppet.vertices.filter((_, i) => i % 4 === 3));
  };
  it("06 跟着萤火虫走，不走出枝条；光靠近就跳走，光走开 3 秒后回来", () => {
    const shadow = createShadow("firefly", [1290, 1394], seeded());
    const step = (chase: [number, number], lamp: [number, number] | null) => (s: number) => shadow.step(s, seat(shadow.x), { lamp, look: chase, chase });
    run(1, step([1330, 190], null));
    expect(shadow.mood).toBe("following");
    run(6, step([1200, 190], null));
    expect(shadow.x).toBeCloseTo(1290, 0);
    run(1.2, step([1200, 190], [1300, 230]));
    expect(shadow.mood).toBe("hiding");
    expect(shown(shadow)).toBe(0);
    run(RETURN - 0.3, step([1200, 190], [200, 600]));
    expect(shadow.mood).toBe("hiding");
    run(1.4, step([1200, 190], [200, 600]));
    expect(shadow.mood).toBe("following");
    expect(shown(shadow)).toBeCloseTo(1);
  });
  it("08 只有被照亮时才看得见", () => {
    const shadow = createShadow("thunder", [1370, 1370], seeded());
    run(1, (s) => shadow.step(s, seat(1370), { lamp: null, look: null, glow: 0 }));
    expect(shown(shadow)).toBe(0);
    shadow.step(STEP, seat(1370), { lamp: null, look: null, glow: 1 });
    expect(shown(shadow)).toBeCloseTo(1);
  });
});

describe("猫尾巴", () => {
  it("根部不动，尖在摆；点一下甩一下，然后平静下来", () => {
    const tail = createTail(seeded());
    const root = () => {
      tail.puppet.write();
      return tail.puppet.vertices[0];
    };
    const swing = (seconds: number) => {
      const at: number[] = [];
      const base: number[] = [];
      run(seconds, (s) => {
        tail.step(s, seat(...TAIL_SEAT), null);
        at.push(tail.tip[0]);
        base.push(root());
      });
      return { tip: Math.max(...at) - Math.min(...at), root: Math.max(...base) - Math.min(...base) };
    };
    const calm = swing(1);
    expect(calm.root).toBeLessThan(1.5);
    expect(calm.tip).toBeGreaterThan(calm.root);
    tail.tap();
    const hit = swing(0.6);
    expect(tail.mood).toBe("flicking");
    expect(hit.tip).toBeGreaterThan(8);
    swing(2);
    expect(Math.abs(tail.tip[0] - 1390)).toBeLessThan(30);
  });
});
