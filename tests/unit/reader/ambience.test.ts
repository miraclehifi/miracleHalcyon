import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceSeason,
  AMBIENCE_EVENT,
  choices,
  refreshAmbience,
  resetSeason,
  resolveAmbience,
  SEASON_STEP_MS,
  setAmbience,
  setWeather,
  type AmbienceChange,
} from "../../../src/lib/reader/ambience";

const root = document.documentElement;
const beijing = (text: string) => Date.parse(`${text}+08:00`);
const WINTER = beijing("2026-12-24T12:00:00");
let changes: string[] = [];
const record = (event: Event) => {
  const { dimension, from, to } = (event as CustomEvent<AmbienceChange>).detail;
  changes.push(`${dimension}:${from}>${to}`);
};

function mockReduced(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduced && query.includes("reduced-motion"), addEventListener: () => {} }));
}

beforeEach(() => {
  vi.useFakeTimers({ now: WINTER });
  mockReduced(false);
  Object.assign(root.dataset, resolveAmbience());
  refreshAmbience();
  changes = [];
  document.addEventListener(AMBIENCE_EVENT, record);
});

afterEach(() => {
  document.removeEventListener(AMBIENCE_EVENT, record);
  vi.runAllTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// [SC-SHELL-13] 默认值与记忆
describe("resolveAmbience", () => {
  it("季节按北京时间月份，月末跨日以北京时间为准", () => {
    const at = (text: string) => resolveAmbience(beijing(text)).season;
    expect(["01", "02", "03", "05", "06", "08", "09", "11", "12"].map((month) => at(`2026-${month}-15T12:00:00`))).toEqual([
      "winter",
      "winter",
      "spring",
      "spring",
      "summer",
      "summer",
      "autumn",
      "autumn",
      "winter",
    ]);
    expect([at("2026-02-28T23:59:59"), at("2026-03-01T00:00:00")]).toEqual(["winter", "spring"]);
  });

  it("天气在同一个北京日期内不变，一年里晴、阴大致各半", () => {
    expect(resolveAmbience(beijing("2026-12-24T00:00:00")).weather).toBe(resolveAmbience(beijing("2026-12-24T23:59:59")).weather);
    const start = beijing("2026-01-01T12:00:00");
    const year = Array.from({ length: 365 }, (_, day) => resolveAmbience(start + day * 86_400_000).weather);
    const clear = year.filter((weather) => weather === "clear").length;
    expect(clear).toBeGreaterThan(145);
    expect(clear).toBeLessThan(220);
  });

  it("手动选择优先；无效值与存储不可用时用自动值", () => {
    sessionStorage.setItem("season", "summer");
    sessionStorage.setItem("weather", "snow");
    localStorage.setItem("ambience", "off");
    const auto = resolveAmbience(WINTER, false);
    expect(resolveAmbience(WINTER)).toEqual({ season: "summer", weather: auto.weather, ambience: "off" });
    expect(auto).toMatchObject({ season: "winter", ambience: "on" });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(resolveAmbience(WINTER)).toEqual(auto);
  });

  it("转成文本后可独立执行（首屏内联脚本）", () => {
    const inline = new Function(`return (${resolveAmbience.toString()})(${WINTER})`) as () => unknown;
    expect(inline()).toEqual(resolveAmbience(WINTER));
  });
});

// [SC-SHELL-12] 季节只能按顺序逐季前进
describe("季节切换", () => {
  it("点一次立即前进一季并记住；连续点击逐季经过，不跳过", () => {
    advanceSeason();
    expect([root.dataset.season, sessionStorage.getItem("season")]).toEqual(["spring", "spring"]);
    advanceSeason();
    advanceSeason();
    expect([root.dataset.season, sessionStorage.getItem("season")]).toEqual(["spring", "autumn"]);
    vi.advanceTimersByTime(SEASON_STEP_MS);
    expect(root.dataset.season).toBe("summer");
    vi.advanceTimersByTime(SEASON_STEP_MS);
    expect(root.dataset.season).toBe("autumn");
    vi.runAllTimers();
    expect(changes).toEqual(["season:winter>spring", "season:spring>summer", "season:summer>autumn"]);
  });

  it("回到自动：逐季前进到当季，清除记忆", () => {
    advanceSeason();
    vi.runAllTimers();
    changes = [];
    expect(choices.season).toBe("spring");
    resetSeason();
    expect([choices.season, sessionStorage.getItem("season")]).toEqual([null, null]);
    vi.runAllTimers();
    expect(changes).toEqual(["season:spring>summer", "season:summer>autumn", "season:autumn>winter"]);
    resetSeason();
    expect(changes).toHaveLength(3);
  });

  it("减弱动效时不停留，仍逐季经过", () => {
    advanceSeason();
    vi.runAllTimers();
    mockReduced(true);
    changes = [];
    resetSeason();
    expect(root.dataset.season).toBe("winter");
    expect(changes).toHaveLength(3);
  });

  it("存储不可用时仍可切换", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    advanceSeason();
    expect([root.dataset.season, choices.season]).toEqual(["spring", "spring"]);
    setAmbience("off");
    expect(root.dataset.ambience).toBe("off");
  });
});

describe("天气与总开关", () => {
  it("手动选择与回到自动；没有变化时不发事件", () => {
    const auto = root.dataset.weather!;
    const other = auto === "clear" ? "overcast" : "clear";
    setWeather(other);
    expect([root.dataset.weather, sessionStorage.getItem("weather"), choices.weather]).toEqual([other, other, other]);
    setWeather(other);
    setWeather(null);
    expect([root.dataset.weather, sessionStorage.getItem("weather"), choices.weather]).toEqual([auto, null, null]);
    expect(changes).toEqual([`weather:${auto}>${other}`, `weather:${other}>${auto}`]);
  });

  it("总开关长期记住，不改动季节与天气", () => {
    advanceSeason();
    setAmbience("off");
    expect([root.dataset.ambience, localStorage.getItem("ambience"), root.dataset.season]).toEqual(["off", "off", "spring"]);
    setAmbience("on");
    expect([root.dataset.ambience, localStorage.getItem("ambience")]).toEqual(["on", null]);
    expect(changes.slice(1)).toEqual(["ambience:on>off", "ambience:off>on"]);
  });

  it("从往返缓存恢复时按存储重新同步，季节同样逐季前进", () => {
    sessionStorage.setItem("season", "summer");
    localStorage.setItem("ambience", "off");
    refreshAmbience();
    vi.runAllTimers();
    expect([root.dataset.season, root.dataset.ambience, choices.season]).toEqual(["summer", "off", "summer"]);
    expect(changes).toEqual(["ambience:on>off", "season:winter>spring", "season:spring>summer"]);
  });
});
