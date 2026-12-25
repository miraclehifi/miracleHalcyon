import { describe, expect, it } from "vitest";
import { activityAt } from "../../../src/components/reader/scene/stage";

// 季节画面的舞台（season-scenes.md"文章页省动"，US-11 BH-05）
describe("activityAt", () => {
  it("文章页操作后 8 秒内为 1，再 2 秒降到 0", () => {
    expect(activityAt(0, false)).toBe(1);
    expect(activityAt(8000, false)).toBe(1);
    expect(activityAt(9000, false)).toBeCloseTo(0.5);
    expect(activityAt(10_000, false)).toBe(0);
    expect(activityAt(60_000, false)).toBe(0);
  });

  it("首页一直为 1", () => {
    expect(activityAt(60_000, true)).toBe(1);
  });
});
