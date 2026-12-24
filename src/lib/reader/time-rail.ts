// 时间导航的圆点（reader module-spec §2 railItems，reader-media.md"时间导航"）：由时间分段生成，纯函数
import type { TimeGroup } from "./shelf-time";

export const RAIL_MAX = 12;

type Segment = Pick<TimeGroup, "key" | "label">;

export interface RailItem {
  key: string; // 点击后跳到的段
  label: string;
  keys: string[]; // 包含的全部段，用来判断当前项
}

const isYear = (segment: Segment) => segment.key.startsWith("year-");
const decadeOf = (segment: Segment) => Math.floor(Number(segment.label) / 10);

// 年份倒序，第一个是最近的一年
function merge(list: readonly Segment[]): RailItem {
  const [first] = list;
  const last = list[list.length - 1];
  return { key: first.key, label: list.length > 1 ? `${last.label}–${first.label}` : first.label, keys: list.map((s) => s.key) };
}

function byDecade(years: readonly Segment[]): RailItem[] {
  const decades = new Map<number, Segment[]>();
  for (const year of years) decades.set(decadeOf(year), [...(decades.get(decadeOf(year)) ?? []), year]);
  return [...decades.values()].map(merge);
}

// 不超过 max 时一段一个；超过时最近的年份尽量各占一个，更早的按年代合并；年代也放不下时剩下的合并为一项。
// 年份以外的段（在看、本月、未知年份…）始终单独一个
export function railItems(groups: readonly Segment[], max = RAIL_MAX): RailItem[] {
  if (groups.length <= max) return groups.map((group) => merge([group]));
  const years = groups.filter(isYear);
  const start = groups.findIndex(isYear);
  const head = groups.slice(0, start).map((group) => merge([group]));
  const tail = groups.slice(start).filter((group) => !isYear(group)).map((group) => merge([group]));
  const room = Math.max(max - head.length - tail.length, 1);
  for (let single = room - 1; single >= 0; single--) {
    const decades = byDecade(years.slice(single));
    if (single + decades.length <= room) return [...head, ...years.slice(0, single).map((year) => merge([year])), ...decades, ...tail];
  }
  const decades = byDecade(years);
  const rest = decades.slice(room - 1).flatMap((item) => item.keys);
  return [...head, ...decades.slice(0, room - 1), merge(years.filter((year) => rest.includes(year.key))), ...tail];
}
