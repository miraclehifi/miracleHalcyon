import { describe, expect, it } from "vitest";
import { railItems } from "../../../src/lib/reader/time-rail";

const years = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => ({ key: `year-${from - i}`, label: String(from - i) }));
const unknown = { key: "unknown", label: "未知年份" };
const brief = (groups: { key: string; label: string }[], max?: number) => railItems(groups, max).map((item) => [item.label, item.key]);

// [SC-SHELF-24] 时间导航的圆点（reader-media.md"时间导航"）
describe("railItems", () => {
  it("段数不超过上限：一段一个，顺序与段名不变", () => {
    const groups = [{ key: "in-progress", label: "在看" }, { key: "this-month", label: "本月" }, ...years(2024, 2019)];
    expect(brief(groups)).toEqual(groups.map((g) => [g.label, g.key]));
    expect(brief([...years(2026, 2016), unknown])).toHaveLength(12);
  });

  it("超过上限：最近的年份各占一个，更早的按年代合并，写实际范围，跳到其中最近的一年", () => {
    const items = railItems([...years(2026, 1998), unknown]);
    expect(items).toHaveLength(12);
    // 2026–2019 各一个，2018–2010、2009–2000、1999–1998 合并
    expect(items.map((i) => i.label)).toEqual(["2026", "2025", "2024", "2023", "2022", "2021", "2020", "2019", "2010–2018", "2000–2009", "1998–1999", "未知年份"]);
    expect(items[8]).toMatchObject({ key: "year-2018", keys: years(2018, 2010).map((g) => g.key) });
  });

  it("年份不连续：范围取实际有的年份，只有一年时写该年", () => {
    const groups = [2026, 2025, 2008, 2003, 1994].map((y) => ({ key: `year-${y}`, label: String(y) }));
    expect(brief(groups, 4)).toEqual([
      ["2026", "year-2026"],
      ["2025", "year-2025"],
      ["2003–2008", "year-2008"],
      ["1994", "year-1994"],
    ]);
  });

  it("年代也放不下：剩下的合并为一项，总数不超过上限，所有段都有归属", () => {
    const groups = [...Array.from({ length: 20 }, (_, i) => ({ key: `year-${2020 - i * 10}`, label: String(2020 - i * 10) })), unknown];
    const items = railItems(groups);
    expect(items).toHaveLength(12);
    expect(items.at(-2)!.label).toBe("1830–1920");
    expect(items.at(-1)!.label).toBe("未知年份");
    expect(items.flatMap((i) => i.keys)).toEqual(groups.map((g) => g.key));
  });
});
