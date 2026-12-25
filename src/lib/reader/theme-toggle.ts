// 主题切换（reader-shell.md"主题切换"、reader module-spec §3）：点击在亮 / 暗之间翻转（以当前实际配色为准），
// 写入 <html data-theme>；从未选择时不设，tokens.css 的 light-dark() 跟随 prefers-color-scheme。
// 切换动画：View Transitions 以按钮中心为圆心圆形扩散（移植自 Magic UI Animated Theme Toggler 的 circle 变体）
import { AMBIENCE_EVENT, announce } from "./ambience";

export type Scheme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
export const THEME_LABELS: Record<Scheme, string> = { light: "主题：亮色", dark: "主题：暗色" };
export const TRANSITION_MS = 400;

const DARK_SCHEME = "(prefers-color-scheme: dark)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const matches = (query: string) => (typeof window.matchMedia === "function" ? window.matchMedia(query).matches : false);

// 存储不可用（隐私模式、被禁用）或旧值 system 时视为未选择
export function readChoice(): Scheme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

// 页面上强制指定的主题；null 为跟随系统
export function forcedScheme(root: HTMLElement = document.documentElement): Scheme | null {
  const forced = root.dataset.theme;
  return forced === "light" || forced === "dark" ? forced : null;
}

export function currentScheme(root: HTMLElement = document.documentElement): Scheme {
  return forcedScheme(root) ?? (matches(DARK_SCHEME) ? "dark" : "light");
}

// null 为跟随系统；实际配色有变化时通知（ambiencechange，维度 theme），两处切换控件靠它同步
export function applyScheme(choice: Scheme | null, root: HTMLElement = document.documentElement): void {
  const from = currentScheme(root);
  if (choice) root.dataset.theme = choice;
  else delete root.dataset.theme;
  try {
    if (choice) localStorage.setItem(THEME_STORAGE_KEY, choice);
    else localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // 只在本次会话生效
  }
  const to = currentScheme(root);
  if (from !== to) announce("theme", from, to);
}

// 起止 clip-path，坐标用视口百分比：Chrome 在 Windows 小数缩放下，::view-transition-new(root) 上的 px 坐标
// 首次过渡时不随缩放换算，会错位（Magic UI #989）。circle() 的百分比半径相对 hypot(w, h) / √2
export function circleClipPath(x: number, y: number, width: number, height: number): [string, string] {
  const at = `at ${(x / width) * 100}% ${(y / height) * 100}%`;
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const percent = (radius / (Math.hypot(width, height) / Math.SQRT2)) * 100;
  return [`circle(0% ${at})`, `circle(${percent}% ${at})`];
}

function render(button: HTMLElement, scheme: Scheme) {
  button.setAttribute("aria-label", THEME_LABELS[scheme]);
}

// 切换并播放扩散动画，圆心为 origin 中心；过渡进行中忽略。配色不变（如系统已是暗色时选"夜"）只记住选择，不播动画
export function switchScheme(choice: Scheme | null, origin: HTMLElement): void {
  const root = document.documentElement;
  if (root.dataset.themeVt === "active") return;
  const update = () => applyScheme(choice, root);
  const next = choice ?? (matches(DARK_SCHEME) ? "dark" : "light");
  if (next === currentScheme(root) || typeof document.startViewTransition !== "function" || matches(REDUCED_MOTION)) {
    update();
    return;
  }

  // innerWidth / innerHeight（含经典滚动条）：百分比相对快照参照框
  const { left, top, width, height } = origin.getBoundingClientRect();
  const clipPath = circleClipPath(left + width / 2, top + height / 2, window.innerWidth, window.innerHeight);
  // 过渡样式只在本次切换期间生效（global.css），起始 clip-path 先用 CSS 固定，避免 Firefox 在动画开始前露出未裁剪的新主题
  root.dataset.themeVt = "active";
  root.style.setProperty("--theme-vt-duration", `${TRANSITION_MS}ms`);
  root.style.setProperty("--theme-vt-clip-from", clipPath[0]);
  let animation: Animation | null = null;
  const cleanup = () => {
    animation?.cancel();
    delete root.dataset.themeVt;
    root.style.removeProperty("--theme-vt-duration");
    root.style.removeProperty("--theme-vt-clip-from");
  };

  const transition = document.startViewTransition(update);
  transition.ready
    .then(() => {
      animation = root.animate(
        { clipPath },
        { duration: TRANSITION_MS, easing: "ease-in-out", fill: "forwards", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  transition.finished.finally(cleanup).catch(() => {});
}

export function bindThemeToggle(button: HTMLElement): void {
  render(button, currentScheme());
  document.addEventListener(AMBIENCE_EVENT, () => render(button, currentScheme()));
  // 未选择时随系统变化；已选择时配色不变
  if (typeof window.matchMedia === "function") {
    window.matchMedia(DARK_SCHEME).addEventListener("change", () => {
      if (forcedScheme()) return;
      const to = currentScheme();
      announce("theme", to === "dark" ? "light" : "dark", to);
    });
  }
  button.addEventListener("click", () => switchScheme(currentScheme() === "dark" ? "light" : "dark", button));
}
