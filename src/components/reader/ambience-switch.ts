// 季节 / 天气 / 昼夜切换面板（reader-shell.md"季节与天气"、ADR-008）：原生脚本，不加载 React。
// 页脚文字与"下一季"的季节名由 AmbienceSwitch.astro 的 CSS 按 <html> 属性给出，这里只负责开关面板和同步控件
import {
  advanceSeason,
  AMBIENCE_EVENT,
  choices,
  refreshAmbience,
  resetSeason,
  setAmbience,
  setWeather,
  type AmbienceChange,
  type Weather,
} from "../../lib/reader/ambience";
import { applyScheme, forcedScheme, readChoice, switchScheme, type Scheme } from "../../lib/reader/theme-toggle";

const SEASON_NAMES: Record<string, string> = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const AUTO = "auto";

export function bindAmbienceSwitch(root: HTMLElement): void {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const trigger = find<HTMLButtonElement>("[data-ambience-trigger]");
  const panel = find("[data-ambience-panel]");
  const auto = find<HTMLButtonElement>("[data-season-auto]");
  const controls = find<HTMLFieldSetElement>("[data-ambience-controls]");
  const enabled = find<HTMLInputElement>("[data-ambience-enabled]");
  const status = find("[data-ambience-status]");
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')];

  const sync = () => {
    const picked: Record<string, string> = { "ambience-weather": choices.weather ?? AUTO, "ambience-theme": forcedScheme() ?? AUTO };
    for (const radio of radios) radio.checked = radio.value === picked[radio.name];
    auto.setAttribute("aria-pressed", String(choices.season === null));
    enabled.checked = document.documentElement.dataset.ambience !== "off";
    controls.disabled = !enabled.checked;
  };

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  };

  trigger.addEventListener("click", () => setOpen(trigger.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    setOpen(false);
    trigger.focus();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!root.contains(event.target as Node)) setOpen(false);
  });
  root.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !root.contains(event.relatedTarget as Node)) setOpen(false);
  });

  find("[data-season-advance]").addEventListener("click", () => {
    advanceSeason();
    sync();
  });
  auto.addEventListener("click", () => {
    resetSeason();
    sync();
  });
  enabled.addEventListener("change", () => setAmbience(enabled.checked ? "on" : "off"));
  for (const radio of radios) {
    radio.addEventListener("change", () => {
      const value = radio.value === AUTO ? null : radio.value;
      if (radio.name === "ambience-weather") setWeather(value as Weather | null);
      else switchScheme(value as Scheme | null, radio.closest("label")!);
      sync(); // 主题过渡中的切换会被忽略，选中项随之复原
    });
  }

  document.addEventListener(AMBIENCE_EVENT, (event) => {
    const { dimension, to } = (event as CustomEvent<AmbienceChange>).detail;
    if (dimension === "season") status.textContent = `季节：${SEASON_NAMES[to]}`;
    sync();
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    if (readChoice() !== forcedScheme()) applyScheme(readChoice());
    refreshAmbience();
    sync();
  });

  refreshAmbience();
  sync();
}
