import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Look, Stage } from "../../../src/components/reader/scene/types";
import { createWeather } from "../../../src/components/reader/scene/weather";
import { snowDepth } from "../../../src/components/reader/scene/weather/cover";
import { createFlock, population, push } from "../../../src/components/reader/scene/weather/kit";
import { moonSpot } from "../../../src/components/reader/scene/weather/moon";
import { surgeAt } from "../../../src/components/reader/scene/weather/rain";
import { RECIPES } from "../../../src/components/reader/scene/weather/recipes";
import { FLASH_GAP, FLASH_PEAK, firstFlash, flashAt, nextFlash } from "../../../src/components/reader/scene/weather/sky";
import { fits, gustAt } from "../../../src/components/reader/scene/weather/wind";

// 季节画面的天气（season-scenes.md，US-11 BH-01、BH-02）
const STEP = 1 / 60;
const HEIGHT = 900;
const flockOf = (speed: number) => {
  const flock = createFlock((scattered) => ({ y: scattered ? Math.random() * HEIGHT : 0 }));
  const run = (seconds: number) => {
    const counts: number[] = [];
    for (let t = 0; t < seconds; t += STEP) {
      flock.step(STEP, (mote) => (mote.y += speed * STEP) > HEIGHT);
      counts.push(flock.motes.length);
    }
    return counts;
  };
  return { ...flock, run };
};

describe("createFlock", () => {
  it.each([
    ["雨", 900],
    ["雪", 30],
  ])("%s：换天气后不再新增，3 秒内落完", (_, speed) => {
    const flock = flockOf(speed);
    flock.snap(80);
    expect(flock.run(2).at(-1)).toBe(80);
    flock.aim(0);
    const counts = flock.run(3);
    counts.slice(1).forEach((count, i) => expect(count).toBeLessThanOrEqual(counts[i]));
    expect(counts.at(-1)).toBe(0);
  });

  it("首次出现时铺满全屏；新天气从入口陆续出现", () => {
    const first = flockOf(30);
    first.snap(60);
    expect(first.motes.some(({ y }) => y > HEIGHT / 2)).toBe(true);

    const later = flockOf(30);
    later.aim(60);
    const counts = later.run(3);
    expect(counts[6]).toBeLessThan(10);
    expect(counts.at(-1)).toBe(60);
  });

  it("只换昼夜时位置不变", () => {
    const flock = flockOf(30);
    flock.snap(40);
    const before = flock.motes.slice(0, 25).map(({ y }) => y);
    flock.snap(25);
    expect(flock.motes.map(({ y }) => y)).toEqual(before);
  });

  it("减弱动效：数量减半，时间不走时粒子不动", () => {
    const wide = { width: 1600, compact: false, reduced: false };
    expect(population(120, { ...wide, reduced: true })).toBe(population(120, wide) / 2);
    expect(population(120, { width: 390, compact: true, reduced: false })).toBe(40);
    const flock = flockOf(30);
    flock.snap(40);
    const before = flock.motes.map(({ y }) => y);
    flock.step(0, (mote) => mote.y > HEIGHT);
    expect(flock.motes.map(({ y }) => y)).toEqual(before);
  });
});

describe("闪电", () => {
  it("第一次在 5–8 秒后，之后间隔 ≥ 20 秒", () => {
    for (const random of [0, 0.5, 1]) {
      expect(firstFlash(random)).toBeGreaterThanOrEqual(5);
      expect(firstFlash(random)).toBeLessThanOrEqual(8);
      expect(nextFlash(random)).toBeGreaterThanOrEqual(FLASH_GAP);
    }
  });

  it("渐亮渐灭，亮度 ≤ 0.35，只出现在夏阴夜", () => {
    const values = Array.from({ length: 300 }, (_, i) => flashAt(i / 100));
    expect(Math.max(...values)).toBeCloseTo(FLASH_PEAK, 2);
    expect(FLASH_PEAK).toBeLessThanOrEqual(0.35);
    expect([values[0], values.at(-1)]).toEqual([0, 0]);
    values.slice(1).forEach((value, i) => expect(Math.abs(value - values[i])).toBeLessThan(0.03));
    expect(Object.entries(RECIPES).filter(([, { lightning }]) => lightning).map(([name]) => name)).toEqual(["summer-overcast-dark"]);
  });
});

describe("其他", () => {
  it("月亮只在秋晴夜，星星只在夏晴夜（稀）与冬晴夜（密）", () => {
    const having = (key: "moon" | "stars") => Object.entries(RECIPES).filter(([, recipe]) => recipe[key]).map(([name]) => name);
    expect(having("moon")).toEqual(["autumn-clear-dark"]);
    expect(having("stars")).toEqual(["summer-clear-dark", "winter-clear-dark"]);
    expect(RECIPES["winter-clear-dark"].stars).toBeGreaterThan(RECIPES["summer-clear-dark"].stars! * 3);
  });

  it("月亮不压文字", () => {
    const text = { left: 500, top: 165, right: 1100, bottom: 545 };
    const { x, y } = moonSpot({ width: 1600, height: 900, ground: 670, header: 69, avoid: [text], compact: false }, 48);
    expect(x + 48 < text.left || x - 48 > text.right || y + 48 < text.top).toBe(true);
    expect(y - 48).toBeGreaterThan(69);
    const narrow = { left: 20, top: 100, right: 370, bottom: 505 };
    expect(moonSpot({ width: 390, height: 800, ground: 635, header: 60, avoid: [narrow], compact: true }, 22).y).toBeGreaterThan(505 + 22);
  });

  it("积雪越来越厚，顶栏处不超过 6px，没有雪时为 0", () => {
    for (let x = 0; x < 1600; x += 40) {
      expect(snowDepth(x, 0, 6, 1.7)).toBe(0);
      expect(snowDepth(x, 1, 6, 1.7)).toBeLessThanOrEqual(6);
      expect(snowDepth(x, 1, 6, 1.7)).toBeGreaterThan(snowDepth(x, 0.4, 6, 1.7));
    }
  });

  it("阵风起止归零；雨势在 0–1 之间起伏", () => {
    expect([gustAt(0), gustAt(1)]).toEqual([0, 0]);
    expect(gustAt(0.28)).toBeCloseTo(1);
    const surges = Array.from({ length: 200 }, (_, i) => surgeAt(i / 5));
    expect(Math.min(...surges)).toBeLessThan(0.15);
    expect(Math.max(...surges)).toBeGreaterThan(0.85);
  });

  it("风线不碰文字", () => {
    const text = { left: 500, top: 165, right: 1100, bottom: 545 };
    expect(fits([text], 60, 400, 300)).toBe(true);
    expect(fits([text], 200, 560, 300)).toBe(false);
    expect(fits([text], 560, 200, 300)).toBe(false);
    expect(fits([text], 400, 800, 640)).toBe(true);
  });

  it("点击推开附近的粒子，离得远的不动", () => {
    const motes = [
      { x: 110, y: 100, vx: 0, vy: 0 },
      { x: 500, y: 100, vx: 0, vy: 0 },
    ];
    push(motes, 100, 100, 200, 300);
    expect(motes[0].vx).toBeGreaterThan(200);
    expect(motes[1].vx).toBe(0);
  });
});

// jsdom 没有画布：用什么都不画的假画布跑完整流程
describe("createWeather", () => {
  const context = () =>
    new Proxy({} as Record<string | symbol, unknown>, {
      get: (target, key) => (target[key] ??= () => ({ addColorStop() {}, width: 1, height: 1, data: new Uint8ClampedArray(4) })),
    }) as unknown as CanvasRenderingContext2D;
  beforeAll(() => {
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
      const fake = context();
      (fake as { canvas: HTMLCanvasElement }).canvas = this;
      this.width = this.height = 1;
      return fake;
    } as never;
    vi.stubGlobal("Path2D", class { moveTo() {} lineTo() {} });
  });

  const LOOKS = Object.keys(RECIPES).map((name) => {
    const [season, weather, scheme] = name.split("-");
    return { season, weather, scheme } as Look;
  });
  const LOOK = (name: string) => LOOKS[Object.keys(RECIPES).indexOf(name)];
  const stageOf = (look: Look, reduced = false) => {
    const branches = { perches: vi.fn(() => []), blow: vi.fn(), shake: vi.fn(), drop: vi.fn() };
    const stage: Stage = {
      look, page: "home", width: 1600, height: 900, ground: 670, header: 69, compact: false, reduced, activity: 1,
      avoid: [{ left: 500, top: 165, right: 1100, bottom: 545 }], pointer: null, light: { x: 1400, y: 300, radius: 170, strength: look.scheme === "dark" ? 1 : 0 },
      lit: context(), glow: context(), branches, flash: 0, color: () => "",
    };
    const actor = createWeather();
    actor.change(stage, null);
    actor.frame(stage, 0);
    const run = (seconds: number, each = () => {}) => {
      for (let t = 0; t < seconds; t += STEP) {
        actor.frame(stage, STEP);
        each();
      }
    };
    const turn = (next: Look) => {
      const from = stage.look;
      stage.look = next;
      actor.change(stage, from);
    };
    return { stage, branches, actor, run, turn };
  };

  it("16 种依次切换、点击、减弱动效都不出错", () => {
    const { stage, actor, run, turn } = stageOf(LOOKS[0]);
    for (const look of LOOKS) {
      turn(look);
      run(0.3);
      actor.tap(stage, 300, 560);
      run(0.6);
      stage.reduced = true;
      actor.frame(stage, 0);
      stage.reduced = false;
    }
  });

  it("秋风弯枝条，换走后归零；减弱动效时不弯", () => {
    const { branches, run, turn } = stageOf(LOOK("autumn-overcast-light"));
    run(6);
    expect(Math.max(...branches.blow.mock.calls.map(([push]) => Math.abs(push)))).toBeGreaterThan(0.6);
    turn(LOOK("autumn-clear-light"));
    run(4);
    expect(branches.blow.mock.lastCall![0]).toBeCloseTo(0);
    const calls = branches.blow.mock.calls.length;
    run(1);
    expect(branches.blow.mock.calls.length).toBe(calls);

    const still = stageOf(LOOK("autumn-overcast-light"), true);
    expect(still.branches.blow).not.toHaveBeenCalled();
  });

  it("夏阴夜会闪，两次间隔 ≥ 20 秒，换走后归零；减弱动效时不闪", () => {
    const { stage, run, turn } = stageOf(LOOK("summer-overcast-dark"));
    const starts: number[] = [];
    let [time, before, peak] = [0, 0, 0];
    run(60, () => {
      time += STEP;
      if (stage.flash && !before) starts.push(time);
      before = stage.flash;
      peak = Math.max(peak, stage.flash);
    });
    expect(starts.length).toBeGreaterThanOrEqual(2);
    expect(starts[0]).toBeGreaterThanOrEqual(5);
    starts.slice(1).forEach((start, i) => expect(start - starts[i]).toBeGreaterThanOrEqual(20));
    expect(peak).toBeLessThanOrEqual(0.35);
    turn(LOOK("autumn-overcast-dark"));
    run(3);
    expect(stage.flash).toBe(0);

    const still = stageOf(LOOK("summer-overcast-dark"), true);
    expect(still.stage.flash).toBe(0);
  });

  it("时间戳倒退的第一帧不出错", () => {
    const { stage, actor } = stageOf(LOOK("winter-clear-dark"));
    expect(() => actor.frame(stage, -0.01)).not.toThrow();
  });
});
