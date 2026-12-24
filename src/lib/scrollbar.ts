// 滚动条显隐（design-tokens.md"滚动条"，参考 macOS）：平时隐藏，滚动时浮出，停下后淡出，鼠标在滚动条上时保持变粗。
// 只在滚动的元素上切换 data-scrollbar，外观全部由 global.css 决定；读者端与后台共用（BaseLayout 引入）
type State = "on" | "hover" | "fade";

export const VISIBLE_MS = 1000; // 停下后停留的时间
export const FADE_MS = 300; // 与 global.css 的淡出时长一致

const MOUSE_DEVICE = "(hover: hover) and (pointer: fine)";
const MIN_GUTTER = 4; // 小于它的宽度差是边框，不是滚动条

// 鼠标是否在元素自己的滚动条上：在内容区之外、边框之内。行内元素的 clientWidth 为 0，排除
function isOverScrollbar(el: HTMLElement, event: MouseEvent): boolean {
  const isRoot = el === document.documentElement;
  if (el.clientWidth === 0) return false;
  const width = isRoot ? window.innerWidth : el.offsetWidth - el.clientLeft * 2;
  const height = isRoot ? window.innerHeight : el.offsetHeight - el.clientTop * 2;
  const hasVertical = width - el.clientWidth >= MIN_GUTTER;
  const hasHorizontal = height - el.clientHeight >= MIN_GUTTER;
  if (!hasVertical && !hasHorizontal) return false;

  const box = isRoot ? { left: 0, top: 0 } : el.getBoundingClientRect();
  const x = event.clientX - box.left - (isRoot ? 0 : el.clientLeft);
  const y = event.clientY - box.top - (isRoot ? 0 : el.clientTop);
  return (hasVertical && x >= el.clientWidth && x < width) || (hasHorizontal && y >= el.clientHeight && y < height);
}

export function bindScrollbars(): () => void {
  if (!window.matchMedia(MOUSE_DEVICE).matches) return () => {};

  const root = document.documentElement;
  const timers = new Map<HTMLElement, number>();
  const controller = new AbortController();
  const options = { capture: true, passive: true, signal: controller.signal };
  let hovered: HTMLElement | null = null;

  function setState(el: HTMLElement, state: State, ms?: number, next?: () => void) {
    window.clearTimeout(timers.get(el));
    timers.delete(el);
    if (el.dataset.scrollbar !== state) el.dataset.scrollbar = state;
    if (next) timers.set(el, window.setTimeout(next, ms));
  }

  function hide(el: HTMLElement) {
    setState(el, "fade", FADE_MS, () => {
      timers.delete(el);
      delete el.dataset.scrollbar;
    });
  }

  function show(el: HTMLElement) {
    if (el === hovered) setState(el, "hover");
    else setState(el, "on", VISIBLE_MS, () => hide(el));
  }

  function setHovered(el: HTMLElement | null) {
    if (el === hovered) return;
    const previous = hovered;
    hovered = el;
    if (previous) show(previous);
    if (el) show(el);
  }

  document.addEventListener(
    "scroll",
    (event) => {
      const el = event.target === document ? root : event.target;
      if (el instanceof HTMLElement) show(el);
    },
    options,
  );
  document.addEventListener(
    "pointermove",
    (event) => {
      const el = event.target;
      setHovered(el instanceof HTMLElement && isOverScrollbar(el, event) ? el : null);
    },
    options,
  );
  root.addEventListener("pointerleave", () => setHovered(null), { signal: controller.signal });

  show(root); // 打开页面时浮出一次，提示可以滚动

  return () => {
    controller.abort();
    for (const timer of timers.values()) window.clearTimeout(timer);
  };
}
