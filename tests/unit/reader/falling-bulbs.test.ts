import { describe, expect, it } from "vitest";
import { bulbsPerSide, dueCount, sideWidth } from "../../../src/components/reader/falling-bulbs";

// 两侧灯泡的数量规则（reader-post-list.md"两侧灯泡"，US-04 BH-11 / BH-12）
describe("两侧灯泡数量", () => {
  it("侧宽 =（视口宽 − 896）/ 2 − 16；不足 200px 时每侧 0 个，最多 20 个", () => {
    expect([1920, 1440, 1328, 800].map(sideWidth)).toEqual([496, 256, 200, 0]);
    expect([496, 256, 200, 199, 0, 900].map(bulbsPerSide)).toEqual([20, 10, 8, 0, 0, 20]);
  });

  it("应落数量随滚动进度增加，滚到底之前掉完；页面不能滚动时全部落下", () => {
    expect(dueCount(0, 1000, 20)).toBe(0);
    expect(dueCount(-30, 1000, 20)).toBe(0); // Safari 回弹
    expect(dueCount(1, 1000, 20)).toBe(1);
    expect(dueCount(450, 1000, 20)).toBe(10);
    expect(dueCount(900, 1000, 20)).toBe(20);
    expect(dueCount(1000, 1000, 20)).toBe(20);
    expect(dueCount(0, 0, 20)).toBe(20);
  });
});
