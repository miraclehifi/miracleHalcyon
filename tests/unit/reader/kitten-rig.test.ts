import { describe, expect, it } from "vitest";
import { createKitten, mesh, weightsAt, type Kitten, type Point } from "../../../src/components/reader/scene/painted/kitten-rig";

// 05 树荫的小猫（season-scenes.md"插画版"，US-11 BH-07）
const FACE: Point = [215, 265];
const steady = () => 0.5;
const run = (kitten: Kitten, seconds: number, fps: number, pointer: (time: number) => Point | null = () => null, each: (time: number) => void = () => {}) => {
  for (let i = 1; i <= Math.round(seconds * fps); i++) {
    kitten.update(1 / fps, pointer(i / fps));
    each(i / fps);
  }
};
const shift = (kitten: Kitten) => {
  kitten.deform();
  return Math.max(...kitten.positions.map((value, i) => Math.abs(value - mesh.rest[i])));
};

// [UT-SCENE-KITTEN][SC-SCENE-07]
describe("小猫的骨骼", () => {
  it("还没动时网格与原图一致；减弱动效（经过时间为 0）不计算", () => {
    const kitten = createKitten(steady);
    expect(shift(kitten)).toBeLessThan(0.01);
    kitten.update(0, FACE);
    expect(shift(kitten)).toBeLessThan(0.01);
    expect(kitten.mood).toBe("asleep");
  });

  it("头、尾、腿的权重只作用在各自的区域，压在枝上的肚子不动", () => {
    expect(weightsAt(...FACE).head).toBe(1);
    expect(weightsAt(...FACE).tail).toBe(0);
    expect(weightsAt(1185, 560)).toMatchObject({ tail: 1, head: 0, hindNear: 0 });
    expect(weightsAt(890, 560).hindNear).toBeGreaterThan(0.9);
    expect(weightsAt(480, 560).paw).toBeGreaterThan(0.9);
    expect(weightsAt(480, 560)).toMatchObject({ hindFar: 0, hindNear: 0, tail: 0 });
    const { head, tail, paw, hindFar, hindNear, body } = weightsAt(650, 400);
    expect([head, tail, paw, hindFar, body].map((value) => Number(value.toFixed(2)))).toEqual([0, 0, 0, 0, 0]);
    expect(hindNear).toBe(0);
  });

  it("睡着时只有轻微起伏，十分钟内网格不散开", () => {
    const kitten = createKitten();
    let most = 0;
    run(kitten, 600, 10, undefined, (time) => {
      if (time % 1 < 0.05) most = Math.max(most, shift(kitten));
    });
    expect(kitten.mood).toBe("asleep");
    expect(most).toBeGreaterThan(3);
    expect(most).toBeLessThan(200); // 尾巴尖
  });
});

describe("小猫的行为", () => {
  it.each([10, 30, 60, 120])("叫醒后睁眼看过来，约 3.4 秒后睡着（每秒 %i 帧时长一致）", (fps) => {
    const kitten = createKitten(steady);
    run(kitten, 1, fps);
    kitten.wake([-600, 500]);
    let slept = 0;
    let widest = 0;
    let looked = 0;
    run(kitten, 6, fps, undefined, (time) => {
      widest = Math.max(widest, kitten.eyes.open);
      looked = Math.min(looked, kitten.eyes.gazeX);
      if (!slept && kitten.mood === "asleep") slept = time;
    });
    expect(widest).toBeGreaterThan(0.9);
    expect(looked).toBeLessThan(-0.5);
    expect(slept).toBeGreaterThan(3.3);
    expect(slept).toBeLessThan(3.6);
    expect(kitten.eyes.open).toBeLessThan(0.01);
  });

  it("在头上来回移动才算抚摸，停着不动不算；移开后恢复", () => {
    const kitten = createKitten(steady);
    run(kitten, 2, 60, () => FACE);
    expect(kitten.mood).toBe("asleep");
    expect(kitten.calm).toBe(false); // 有人靠近，跟随屏幕刷新率
    run(kitten, 1.5, 60, (time) => [FACE[0] + Math.sin(time * 16) * 110, FACE[1] - 60]);
    expect(kitten.mood).toBe("petted");
    run(kitten, 3, 60);
    expect(kitten.mood).toBe("asleep");
  });

  it("鼠标靠近时仍闭着眼", () => {
    const kitten = createKitten(steady);
    let widest = 0;
    run(kitten, 4, 60, () => [500, 100], () => (widest = Math.max(widest, kitten.eyes.open)));
    expect(widest).toBeLessThan(0.01);
  });
});
