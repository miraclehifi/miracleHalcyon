// 季节画面的舞台（specs/ui/pages/season-scenes.md、ADR-008）：原生脚本，不加载 React。
// 测量文字区与底部，跑动画循环，画暖光与夜色；天气和居民作为 SceneActor 接入
import { AMBIENCE_EVENT, type Season, type Weather } from "../../../lib/reader/ambience";
import { currentScheme } from "../../../lib/reader/theme-toggle";
import { bindGrowingBranches } from "../growing-branches";
import { onBlankClick } from "./blank";
import { createPainted } from "./painted/actor";
import type { Cast } from "./painted/live";
import { createResidents } from "./residents";
import type { Look, SceneActor, Stage } from "./types";
import { createWeather } from "./weather";

const ACTIVE_MS = 8000;
const FADE_MS = 2000;
const LIGHT_RADIUS = 170;
const LIGHT_LAG = 9; // 越大跟得越紧
const MASK_SCALE = 1 / 32; // 文字区遮罩用小图放大，边缘自然柔和
const MASK_ALPHA = 0.9;

// 首页有插画版的组合：用哪一份，各自的清单用到时才加载
const PAINTED: Record<string, string> = Object.fromEntries(["spring", "summer", "autumn", "winter"].flatMap((season) => ["clear-light", "clear-dark", "overcast-light", "overcast-dark"].map((rest) => [`${season}-${rest}`, season])));
// 插画版里灯没人管时停在哪一块的哪里：默认右侧那根枝条
const LAMP_REST: Record<string, [part: string, x: number, y: number]> = { "summer-clear-dark": ["branch", 0.303, 0.961], "summer-overcast-dark": ["left", 0.59, 0.513], "autumn-clear-dark": ["rest", 0, 0], "autumn-overcast-dark": ["rest", 0, 0], "winter-clear-dark": ["rest", 0, 0], "winter-overcast-dark": ["rest", 0, 0] };
const LAMP_USUAL: [string, number, number] = ["branch", 0.39, 0.6];
const CASTS: Record<string, () => Promise<{ cast: Cast }>> = { summer: () => import("./painted/summer"), spring: () => import("./painted/spring"), autumn: () => import("./painted/autumn"), winter: () => import("./painted/winter") };

// 文章页最后一次操作后天气的活动度；首页一直为 1
export const activityAt = (idleMs: number, always: boolean): number =>
  always ? 1 : Math.min(1, Math.max(0, 1 - (idleMs - ACTIVE_MS) / FADE_MS));

export function bindSeasonScene(root: HTMLElement): void {
  const html = document.documentElement;
  const branchLayer = root.querySelector<HTMLElement>("[data-growing-branches]");
  const branches = branchLayer ? bindGrowingBranches(branchLayer) : null;
  const canvas = (name: string) => root.querySelector<HTMLCanvasElement>(`[data-scene-canvas="${name}"]`)!.getContext("2d")!;
  const veil = root.querySelector<HTMLElement>("[data-scene-veil]")!;
  const probe = root.querySelector<HTMLElement>("[data-scene-probe]")!;
  const wide = window.matchMedia("(min-width: 1280px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mask = document.createElement("canvas");
  const maskContext = mask.getContext("2d")!;
  const page = root.dataset.page as Stage["page"];
  const look = (): Look => ({ season: html.dataset.season as Season, weather: html.dataset.weather as Weather, scheme: currentScheme() });

  let colors = new Map<string, string>();
  const stage: Stage = {
    look: look(),
    page,
    width: 0,
    height: 0,
    ground: 0,
    header: null,
    compact: false,
    reduced: reducedMotion.matches,
    activity: 1,
    avoid: [],
    pointer: null,
    light: { x: 0, y: 0, radius: LIGHT_RADIUS, strength: 0 },
    lit: canvas("lit"),
    glow: canvas("glow"),
    branches,
    flash: 0,
    color(token, alpha = 1) {
      let value = colors.get(token);
      if (!value) {
        probe.style.color = `var(--${token})`;
        value = getComputedStyle(probe).color.match(/[\d.]+/g)!.slice(0, 3).join(" ");
        colors.set(token, value);
      }
      return `rgb(${value} / ${alpha})`;
    },
  };
  const plain: SceneActor[] = [createWeather(), createResidents(root)];
  // 首页有插画版的组合（season-scenes.md"插画版"），此时两块画布不用。和 painted.css 的显示条件一致
  const paintings = new Map([...document.querySelectorAll<HTMLElement>("[data-painted]")].map((el) => [el.dataset.painted!, [createPainted(el, CASTS[el.dataset.painted!])]]));
  const paintedNow = () => paintings.get(PAINTED[root.dataset.scene!]);
  const onCanvas = () => !paintedNow();
  const cast = (): SceneActor[] => paintedNow() ?? plain;
  const enabled = () => html.dataset.ambience !== "off" && (page === "home" || wide.matches);

  let pointer: { x: number; y: number } | null = null;
  let touched = performance.now();
  let last = 0;
  let raf = 0;
  let shown = false;

  let home: { x: number; y: number } | null = null; // 插画版里灯停在哪，量一次记住
  const measure = () => {
    home = null;
    const avoid = [...document.querySelectorAll<HTMLElement>("[data-scene-avoid], [data-side-text], main article")];
    stage.avoid = avoid.map((el) => el.getBoundingClientRect()).filter(({ width, height, bottom, top }) => width > 0 && height > 0 && bottom > 0 && top < stage.height);
    const header = document.querySelector("[data-site-header]")?.getBoundingClientRect();
    stage.header = header && header.bottom > 0 ? header.bottom : null;
    const footer = document.querySelector("body > footer")?.getBoundingClientRect().top ?? Infinity;
    stage.ground = Math.min(stage.height, footer);
    root.style.setProperty("--ground", `${stage.ground}px`);

    maskContext.setTransform(MASK_SCALE, 0, 0, MASK_SCALE, 0, 0);
    maskContext.clearRect(0, 0, stage.width, stage.height);
    maskContext.fillStyle = `rgb(0 0 0 / ${MASK_ALPHA})`;
    for (const { left, top, right, bottom } of stage.avoid) maskContext.fillRect(left - 8, top - 8, right - left + 16, bottom - top + 16);
    if (header) maskContext.fillRect(0, header.top, stage.width, header.height - 16); // 底线上要积雪，留出来
  };
  const resize = () => {
    stage.width = html.clientWidth;
    stage.height = window.innerHeight;
    stage.compact = stage.width < 768;
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    for (const context of [stage.lit, stage.glow]) {
      context.canvas.width = Math.round(stage.width * ratio);
      context.canvas.height = Math.round(stage.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    mask.width = Math.ceil(stage.width * MASK_SCALE);
    mask.height = Math.ceil(stage.height * MASK_SCALE);
    measure();
  };

  // 没有鼠标时光停在右上方空白处，手机停在右上角
  const lightHome = () => {
    if (home) return home;
    const [part, x, y] = LAMP_REST[root.dataset.scene!] ?? LAMP_USUAL;
    const box = paintedNow() && document.querySelector(`[data-painted="${PAINTED[root.dataset.scene!]}"] [data-painted-${part}]`)?.getBoundingClientRect();
    if (box?.width) return (home = { x: box.left + box.width * x, y: box.top + box.height * y });
    return stage.compact ? { x: stage.width - 48, y: 120 } : { x: stage.width - Math.min(200, stage.width * 0.12), y: stage.height * 0.36 };
  };
  const moveLight = (seconds: number): boolean => {
    const { light } = stage;
    const goal = pointer ?? lightHome();
    const pace = stage.reduced || !light.strength ? 1 : 1 - Math.exp(-seconds * LIGHT_LAG);
    light.x += (goal.x - light.x) * pace;
    light.y += (goal.y - light.y) * pace;
    const { season, weather, scheme } = stage.look;
    light.strength = scheme === "light" ? 0 : season === "summer" && weather === "clear" ? 0.5 : 1;
    return light.strength > 0 && Math.hypot(goal.x - light.x, goal.y - light.y) > 0.5;
  };
  const drawLight = () => {
    const { light, glow, flash } = stage;
    veil.style.setProperty("--light-x", `${light.x.toFixed(1)}px`);
    veil.style.setProperty("--light-y", `${light.y.toFixed(1)}px`);
    veil.style.setProperty("--light-hole", light.strength.toFixed(2));
    veil.style.setProperty("--flash", flash.toFixed(3));
    if (!light.strength) return;
    const warm = glow.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.radius);
    warm.addColorStop(0, stage.color("lamp"));
    warm.addColorStop(0.55, stage.color("lamp", 0.36)); // 外圈缓缓收尽，不露出圆边
    warm.addColorStop(1, stage.color("lamp", 0));
    glow.globalAlpha = 0.2 * light.strength;
    glow.fillStyle = warm;
    glow.fillRect(light.x - light.radius, light.y - light.radius, light.radius * 2, light.radius * 2);
    glow.globalAlpha = 1;
  };

  const paint = (seconds: number): boolean => {
    const moving = moveLight(seconds);
    if (!onCanvas()) {
      for (const actor of cast()) actor.frame(stage, seconds);
      return moving;
    }
    for (const context of [stage.lit, stage.glow]) context.clearRect(0, 0, stage.width, stage.height);
    for (const actor of plain) {
      for (const context of [stage.lit, stage.glow]) context.save();
      actor.frame(stage, seconds);
      for (const context of [stage.lit, stage.glow]) context.restore();
    }
    for (const context of [stage.lit, stage.glow]) {
      context.globalCompositeOperation = "destination-out";
      context.drawImage(mask, 0, 0, mask.width / MASK_SCALE, mask.height / MASK_SCALE);
      context.globalCompositeOperation = "source-over";
    }
    drawLight(); // 不受文字区遮罩影响，否则经过文字时会切出硬边
    return moving;
  };
  const tick = (time: number) => {
    const seconds = Math.min(onCanvas() ? 0.05 : 0.25, Math.max(0, (time - last) / 1000)); // 首帧的时间可能早于唤醒那一刻
    last = time;
    stage.activity = activityAt(time - touched, page === "home");
    const moving = paint(seconds);
    raf = stage.activity > 0 || moving ? requestAnimationFrame(tick) : 0;
    root.toggleAttribute("data-running", raf > 0);
  };
  const wake = () => {
    if (raf || !shown || document.hidden) return;
    if (stage.reduced) {
      paint(0);
      return;
    }
    last = performance.now();
    root.setAttribute("data-running", "");
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    root.removeAttribute("data-running");
  };
  const touch = () => {
    touched = performance.now();
    wake();
  };

  // 开关、宽度、组合变化后重新对齐；换昼夜时要立刻画好，主题的扩散动画会截取这一刻的画面
  const refresh = () => {
    const on = enabled();
    root.toggleAttribute("data-on", on);
    if (!on) {
      shown = false;
      stop();
      return;
    }
    const from = shown ? stage.look : null;
    stage.look = look();
    stage.reduced = reducedMotion.matches;
    colors = new Map();
    const { season, weather, scheme } = stage.look;
    root.dataset.scene = `${season}-${weather}-${scheme}`;
    home = null;
    home = null;
    if (!shown || stage.width !== html.clientWidth || stage.height !== window.innerHeight) resize();
    shown = true;
    if (!from || from.season !== season || from.weather !== weather || from.scheme !== scheme) for (const actor of cast()) actor.change(stage, from);
    paint(0);
    if (stage.reduced) stop();
    touch();
  };

  document.addEventListener(AMBIENCE_EVENT, refresh);
  reducedMotion.addEventListener("change", refresh);
  let resizing = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizing);
    resizing = window.setTimeout(refresh, 150);
  });
  window.addEventListener(
    "scroll",
    () => {
      if (!shown) return;
      measure();
      touch();
    },
    { passive: true },
  );
  document.addEventListener(
    "pointermove",
    (event) => {
      if (!stage.pointer?.touch || event.pointerType !== "mouse") stage.pointer = { x: event.clientX, y: event.clientY, touch: event.pointerType !== "mouse" };
      if (event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      if (stage.light.strength) wake();
    },
    { passive: true },
  );
  const leave = () => (stage.pointer = null);
  document.documentElement.addEventListener("pointerleave", leave);
  for (const type of ["pointerup", "pointercancel"] as const)
    document.addEventListener(type, (event) => {
      if (event.pointerType !== "mouse") leave();
    });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : wake()));
  onBlankClick(
    (x, y) => {
      touch();
      for (const actor of cast()) actor.tap(stage, x, y);
    },
    () => shown && !stage.reduced,
  );
  new ResizeObserver(() => {
    if (!shown) return;
    measure();
    wake();
  }).observe(document.body); // 图片、字体加载后文字区会变
  refresh();
  requestAnimationFrame(() => html.setAttribute("data-scene-moves", "")); // 之后的切换才有收起的过渡（painted.css）
}
