import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createResidents } from "../../../src/components/reader/scene/residents";
import { areaOf, awayFor, fits, freeSpans, groundSpot, idleGap, roamGap, roleFor, route } from "../../../src/components/reader/scene/residents/cast";
import type { Look, Perch, Stage } from "../../../src/components/reader/scene/types";

// 居民（season-scenes.md"居民"，US-11 BH-04）
const look = (name: string) => {
  const [season, weather, scheme] = name.split("-");
  return { season, weather, scheme } as Look;
};

describe("roleFor：16 种组合各对应哪种居民与姿态", () => {
  it.each([
    ["spring-clear-light", "sparrow", undefined, "perch"],
    ["spring-clear-dark", "shadow", "peek", "perch"],
    ["spring-overcast-light", "sparrow-puffed", undefined, "perch"],
    ["spring-overcast-dark", "shadow", "umbrella", "ground"],
    ["summer-clear-light", "cat", undefined, "perch"],
    ["summer-clear-dark", "shadow", "firefly", "ground"],
    ["summer-overcast-light", "cat-tail", undefined, "perch"],
    ["summer-overcast-dark", "shadow", "glimpse", "ground"],
    ["autumn-clear-light", "squirrel", undefined, "perch"],
    ["autumn-clear-dark", "shadow", "moon", "ground"],
    ["autumn-overcast-light", "squirrel-hug", undefined, "perch"],
    ["autumn-overcast-dark", "shadow", "shelter", "ground"],
    ["winter-clear-light", "rabbit", undefined, "ground"],
    ["winter-clear-dark", "shadow", "stars", "ground"],
    ["winter-overcast-light", "rabbit-ears", undefined, "ground"],
    ["winter-overcast-dark", "prints", undefined, "ground"],
  ])("%s → %s", (name, figure, pose, home) => {
    expect(roleFor(look(name))).toMatchObject({ figure, home });
    expect(roleFor(look(name)).pose).toBe(pose);
  });
});

describe("时间", () => {
  it("5–12 秒动一次，受惊后 6–10 秒回来，散步间隔至少 25 秒", () => {
    expect([idleGap(0), idleGap(1)]).toEqual([5000, 12_000]);
    expect([awayFor(0), awayFor(1)]).toEqual([6000, 10_000]);
    expect(roamGap(0)).toBeGreaterThanOrEqual(25_000);
  });
});

describe("位置避开文字区", () => {
  const size = { left: 30, right: 20, up: 40, down: 0 };
  const place = { width: 1600, header: 68, ground: 900, avoid: [{ left: 385, top: 125, right: 1185, bottom: 1400 }] };

  it("朝左时范围左右对调", () => {
    expect(areaOf({ x: 100, y: 200, facing: -1 }, size)).toEqual({ left: 80, right: 130, top: 160, bottom: 200 });
  });

  it("与文字的距离不足 24px 就不行", () => {
    expect(fits({ x: 385 - 24 - 20, y: 900, facing: 1 }, size, place)).toBe(true);
    expect(fits({ x: 385 - 23 - 20, y: 900, facing: 1 }, size, place)).toBe(false);
    expect(fits({ x: 100, y: 110, facing: 1 }, size, place)).toBe(false); // 碰到顶栏
  });

  it("底部选在偏好的一侧、脸朝中间；这一侧被占就换另一侧，都放不下就不出现", () => {
    expect(groundSpot(size, place, "left")).toMatchObject({ x: 216, y: 900, facing: 1 });
    expect(groundSpot(size, place, "right")).toMatchObject({ x: 1384, facing: -1 });
    const left = { left: 0, top: 800, right: 380, bottom: 900 };
    expect(groundSpot(size, { ...place, avoid: [...place.avoid, left] }, "left")!.x).toBeGreaterThan(1200);
    expect(groundSpot(size, { ...place, avoid: [{ left: 0, top: 0, right: 1600, bottom: 900 }] }, "left")).toBeNull();
  });

  it("走过底部时跳过文字所在的一段", () => {
    const spans = freeSpans(size, place);
    expect(spans).toEqual([
      [38, 331],
      [1239, 1562],
    ]);
    expect(route(spans, 100, 1500)).toEqual([
      [100, 331],
      [1239, 1500],
    ]);
    expect(route(spans, 1500, 100)).toEqual([
      [1500, 1239],
      [331, 100],
    ]);
    expect(freeSpans(size, { ...place, avoid: [{ left: 500, top: 100, right: 1100, bottom: 800 }] })).toEqual([[38, 1562]]); // 文字在上方，不挡路
  });
});

describe("离开与回来", () => {
  const FIGURES = ["sparrow", "sparrow-fly", "cat", "shadow", "rabbit"];
  let root: HTMLElement;
  let stage: Stage;
  let perches: Perch[];
  const shown = () => [...root.querySelectorAll<SVGElement>("[data-in]")].map(({ dataset }) => dataset.resident);
  const start = (name: string) => {
    stage.look = look(name);
    const residents = createResidents(root);
    residents.change(stage, null);
    vi.advanceTimersByTime(3500); // 等树枝长好
    return residents;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    // jsdom 没有 WAAPI：到时间后触发 onfinish
    Element.prototype.animate = function (_frames: unknown, options: KeyframeAnimationOptions) {
      const animation = { onfinish: null as (() => void) | null, cancel: () => clearTimeout(timer) };
      const timer = setTimeout(() => animation.onfinish?.(), options.duration as number);
      return animation as unknown as Animation;
    } as never;
    root = document.createElement("div");
    root.dataset.on = "";
    root.innerHTML = `<svg data-scene-residents>${FIGURES.map((name) => `<g data-resident="${name}"><g class="act"></g></g>`).join("")}</svg>`;
    perches = [{ x: 200, y: 400, angle: 5, side: "left" }];
    stage = {
      width: 1600,
      height: 900,
      ground: 900,
      header: 68,
      compact: false,
      reduced: false,
      avoid: [{ left: 385, top: 125, right: 1185, bottom: 1400 }],
      light: { x: 0, y: 0, radius: 170, strength: 0 },
      branches: { perches: () => perches, blow() {}, shake() {}, drop() {} },
      flash: 0,
    } as unknown as Stage;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("麻雀受惊后飞走，6–10 秒后回来", () => {
    const residents = start("spring-clear-light");
    expect(shown()).toEqual(["sparrow"]);
    residents.tap(stage, 300, 300);
    expect(shown()).toEqual(["sparrow-fly"]);
    vi.advanceTimersByTime(5900);
    expect(shown()).toEqual([]);
    vi.advanceTimersByTime(5000);
    expect(shown()).toEqual(["sparrow"]);
  });

  it("猫只抬头，不离开", () => {
    const residents = start("summer-clear-light");
    residents.tap(stage, 300, 300);
    expect(shown()).toEqual(["cat"]);
    expect(root.querySelector("[data-awake]")).not.toBeNull();
    vi.advanceTimersByTime(4000);
    expect(root.querySelector("[data-awake]")).toBeNull();
  });

  it("小影子在暖光中心 120px 内时躲开，光离开 3 秒后回来", () => {
    const residents = start("autumn-clear-dark");
    expect(shown()).toEqual(["shadow"]);
    const x = Number(/translate\(([\d.]+)/.exec(root.querySelector("[data-in]")!.getAttribute("transform")!)![1]);
    stage.light = { x: x + 60, y: 880, radius: 170, strength: 1 };
    residents.frame(stage, 0.016);
    vi.advanceTimersByTime(20_000);
    residents.frame(stage, 0.016);
    expect(shown()).toEqual([]); // 光还在，不回来
    stage.light.x = 800;
    residents.frame(stage, 0.016);
    vi.advanceTimersByTime(2900);
    expect(shown()).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(shown()).toEqual(["shadow"]);
  });

  it("光停在小影子原来的位置时，换组合后仍会出场", () => {
    const residents = start("spring-clear-dark");
    stage.light = { x: 200, y: 380, radius: 170, strength: 1 };
    residents.frame(stage, 0.016);
    const from = stage.look;
    stage.look = look("summer-clear-dark");
    residents.change(stage, from);
    residents.frame(stage, 0.016);
    vi.advanceTimersByTime(600);
    expect(root.querySelector("[data-in]")!.getAttribute("data-pose")).toBe("firefly");
  });

  it("没有树枝时动物站在底部；枝条不见了就换地方，不悬空", () => {
    perches = [];
    stage.width = 1000;
    stage.avoid = [];
    start("spring-clear-light");
    expect(root.querySelector<SVGElement>("[data-in]")!.dataset.stand).toBe("ground");
  });

  it("减弱动效时直接出现，光靠近也不动", () => {
    stage.reduced = true;
    stage.look = look("autumn-clear-dark");
    const residents = createResidents(root);
    residents.change(stage, null);
    expect(shown()).toEqual(["shadow"]);
    stage.light = { x: 1384, y: 880, radius: 170, strength: 1 };
    residents.frame(stage, 0);
    expect(shown()).toEqual(["shadow"]);
  });
});
