import { describe, expect, it } from "vitest";
import type { Point } from "../../../src/components/reader/scene/painted/kitten-rig";
import { createPeek } from "../../../src/components/reader/scene/painted/peek";
import { createPuffed } from "../../../src/components/reader/scene/painted/puffed";
import { createSparrow } from "../../../src/components/reader/scene/painted/sparrow";
import { createUmbrella } from "../../../src/components/reader/scene/painted/umbrella";

// 春季的四位居民（season-scenes.md"插画版 · 春季"，US-11 BH-08）
const SEAT = { x: 1373, y: 306.5, angle: 0, speed: 0 };
const REST: Point = [1373, 306.5];
const steady = () => 0.5;
const play = (seconds: number, step: (seconds: number) => void, fps = 60) => {
  for (let i = 0; i < seconds * fps; i++) step(1 / fps);
};

// [UT-SCENE-SPARROW][SC-SCENE-08]
describe("01 麻雀", () => {
  it.each([10, 60])("点一下飞走，6–10 秒后回来（每秒 %i 帧）", (fps) => {
    const sparrow = createSparrow(steady);
    const step = (seconds: number) => void sparrow.step(seconds, SEAT, null, 0);
    play(1, step, fps);
    expect(sparrow.startle()).toBe(true);
    expect(sparrow.startle()).toBe(false);
    play(3, step, fps);
    expect(sparrow.mood).toBe("away");
    play(9, step, fps);
    expect(sparrow.mood).toBe("perched");
  });
});

// [UT-SCENE-PEEK][SC-SCENE-08]
describe("02 探头的小影子", () => {
  it("光靠近就缩回花里，光走开 3 秒后再探头", () => {
    const peek = createPeek(REST, steady);
    const at = (lamp: Point | null) => (seconds: number) => peek.step(seconds, SEAT, lamp);
    play(2, at([1100, 600]));
    expect(peek.mood).toBe("peeking");
    play(0.5, at([1340, 240]));
    expect(peek.mood).toBe("hiding");
    play(2.8, at([1100, 600]));
    expect(peek.mood).toBe("hiding");
    play(0.5, at([1100, 600]));
    expect(peek.mood).toBe("peeking");
  });
});

// [UT-SCENE-PUFFED][SC-SCENE-08]
describe("03 缩成团的麻雀", () => {
  it("点一下眯开眼，随后又闭上；脚一直抓着枝条", () => {
    const puffed = createPuffed(steady);
    const step = (seconds: number) => puffed.step(seconds, SEAT, null);
    play(1, step);
    expect(puffed.mood).toBe("dozing");
    puffed.tap();
    play(0.3, step);
    expect(puffed.mood).toBe("watching");
    puffed.puppet.write();
    const lowest = Math.max(...puffed.puppet.vertices.filter((_, i) => i % 4 === 1));
    expect(Math.abs(lowest - SEAT.y)).toBeLessThan(12);
    play(3, step);
    expect(puffed.mood).toBe("dozing");
  });
});

// [UT-SCENE-UMBRELLA][SC-SCENE-08]
describe("04 撑叶子的小影子", () => {
  const ground = { from: 848, to: 1052, y: 787 };
  it("偶尔走几步，不走出空地", () => {
    const umbrella = createUmbrella();
    const seen: number[] = [];
    play(90, (seconds) => {
      umbrella.step(seconds, ground, [1200, 420]);
      seen.push(umbrella.at);
    });
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(ground.from - 1);
    expect(Math.max(...seen)).toBeLessThanOrEqual(ground.to + 1);
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(30);
  });

  it("光靠近就躲进暗处，光走开 3 秒后回来", () => {
    const umbrella = createUmbrella(steady);
    const shown = () => {
      umbrella.puppet.write();
      return Math.max(...umbrella.puppet.vertices.filter((_, i) => i % 4 === 3));
    };
    play(2, (seconds) => umbrella.step(seconds, ground, [1200, 300]));
    expect(shown()).toBe(1);
    play(2, (seconds) => umbrella.step(seconds, ground, [umbrella.at, 740]));
    expect(umbrella.mood).toBe("hiding");
    expect(shown()).toBe(0);
    play(5, (seconds) => umbrella.step(seconds, ground, [1200, 300]));
    expect(umbrella.mood).not.toBe("hiding");
    expect(shown()).toBe(1);
  });
});
