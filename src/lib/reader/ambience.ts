// 季节 / 天气状态（reader-shell.md"季节与天气"）：写在 <html data-season | data-weather | data-ambience>；昼夜即主题（theme-toggle.ts）。
// 任一维度变化时在 document 上发 ambiencechange，过渡动画监听它即可；季节的 from、to 始终相邻
export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];
export type Weather = "clear" | "overcast";
export interface AmbienceState {
  season: Season;
  weather: Weather;
  ambience: "on" | "off"; // 总开关"显示季节与天气"
}
export interface AmbienceChange {
  dimension: keyof AmbienceState | "theme";
  from: string;
  to: string;
}

export const AMBIENCE_EVENT = "ambiencechange";
export const SEASON_STEP_MS = 1400; // 连续前进时每一季至少停留的时间：够旧叶落下、新叶长出（season-scenes.md"换季"）

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

// 当前应有的状态；stored 为 false 时只算自动值。
// ReaderLayout 用 toString() 把它内联到 <head>，所以函数体内不能引用外部变量
export function resolveAmbience(now: number = Date.now(), stored = true): AmbienceState {
  const read = (area: "localStorage" | "sessionStorage", key: string, allowed: string[]) => {
    try {
      const value = stored ? window[area].getItem(key) : null;
      return value && allowed.includes(value) ? value : null;
    } catch {
      return null;
    }
  };
  const seasons = ["spring", "summer", "autumn", "winter"];
  const beijing = now + 8 * 3600 * 1000;
  const month = new Date(beijing).getUTCMonth(); // 0 为一月；三月是春季第一个月
  let hash = Math.floor(beijing / 86400000); // 北京日期 → 固定的随机数（mulberry32）
  hash = Math.imul(hash, 0x6d2b79f5);
  hash = Math.imul(hash ^ (hash >>> 15), hash | 1);
  hash ^= hash + Math.imul(hash ^ (hash >>> 7), hash | 61);
  return {
    season: read("sessionStorage", "season", seasons) ?? seasons[Math.floor(((month + 10) % 12) / 3)],
    weather: read("sessionStorage", "weather", ["clear", "overcast"]) ?? (((hash ^ (hash >>> 14)) & 1) === 0 ? "clear" : "overcast"),
    ambience: read("localStorage", "ambience", ["off"]) ?? "on",
  } as AmbienceState;
}

export function announce(dimension: AmbienceChange["dimension"], from: string, to: string): void {
  document.dispatchEvent(new CustomEvent<AmbienceChange>(AMBIENCE_EVENT, { detail: { dimension, from, to } }));
}

function change<K extends keyof AmbienceState>(dimension: K, to: AmbienceState[K]) {
  const { dataset } = document.documentElement;
  const from = dataset[dimension] ?? "";
  if (from === to) return;
  dataset[dimension] = to;
  announce(dimension, from, to);
}

// 存储不可用时只在当前页面有效
function store(area: "localStorage" | "sessionStorage", key: string, value: string | null) {
  try {
    if (value) window[area].setItem(key, value);
    else window[area].removeItem(key);
  } catch {
    // 忽略
  }
}

function hasStored(key: string): boolean {
  try {
    return sessionStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

// 手动选择；null 为自动
export const choices: { season: Season | null; weather: Weather | null } = { season: null, weather: null };

const nextSeason = (season: Season): Season => SEASONS[(SEASONS.indexOf(season) + 1) % SEASONS.length];
const currentSeason = () => document.documentElement.dataset.season as Season;

let target: Season | null = null; // 正在前往的季节；null 为已停下
let timer = 0;

function walk() {
  timer = 0;
  while (target && target !== currentSeason()) {
    change("season", nextSeason(currentSeason()));
    if (!window.matchMedia(REDUCED_MOTION).matches) {
      timer = window.setTimeout(walk, SEASON_STEP_MS);
      return;
    }
  }
  target = null;
}

function headTo(season: Season) {
  target = season;
  if (!timer) walk();
}

export function advanceSeason(): void {
  choices.season = nextSeason(target ?? currentSeason());
  store("sessionStorage", "season", choices.season);
  headTo(choices.season);
}

export function resetSeason(): void {
  choices.season = null;
  store("sessionStorage", "season", null);
  headTo(resolveAmbience(Date.now(), false).season);
}

export function setWeather(weather: Weather | null): void {
  choices.weather = weather;
  store("sessionStorage", "weather", weather);
  change("weather", weather ?? resolveAmbience(Date.now(), false).weather);
}

export function setAmbience(ambience: "on" | "off"): void {
  store("localStorage", "ambience", ambience === "off" ? "off" : null);
  change("ambience", ambience);
}

// 页面加载后、从往返缓存恢复时：按存储同步手动选择与当前状态
export function refreshAmbience(): void {
  const state = resolveAmbience();
  choices.season = hasStored("season") ? state.season : null;
  choices.weather = hasStored("weather") ? state.weather : null;
  change("ambience", state.ambience);
  change("weather", state.weather);
  headTo(state.season);
}
