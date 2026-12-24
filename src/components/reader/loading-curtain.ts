// 加载幕布（reader-shell.md"加载幕布"）：点站内链接时盖上，页面解析完就收走。
// 状态写在 html[data-curtain]，动画见 styles/loading-curtain.css：
//   first / covered / lit —— 首帧起盖住（由 ReaderLayout 的 head 内联脚本决定）；in —— 旧页盖上；out —— 收走
export const SEEN_KEY = "loading-seen"; // localStorage：完整播过一次灯泡点亮
export const PASS_KEY = "loading-curtain"; // sessionStorage：旧页交给新页的状态，新页读取后即删除

const ENTER_MS = 320; // 两层都盖满：260 + 60
const LIT_MS = ENTER_MS + 200 + 900; // 旧页上灯泡完全点亮
const OUT_MS = 600; // 两层都滑出：500 + 100
const GIVE_UP_MS = 8000; // 跳转没有结果（断网、被取消）时回到原页

const root = document.documentElement;

const store = (storage: () => Storage, key: string, value: string | null) => {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    // 存储不可用：新页不接力，直接显示
  }
};

/** 这次点击会离开当前页、进入另一读者页时返回目标地址，否则返回 null（交给浏览器处理） */
export function curtainTarget(event: MouseEvent, current: URL | Location): string | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return null;
  const url = new URL(link.href, current.href);
  if (url.origin !== current.origin || /^\/(admin|api)(\/|$)/.test(url.pathname) || /\.\w+$/.test(url.pathname)) return null;
  if (url.pathname === current.pathname && url.search === current.search) return null;
  return url.href;
}

export function bindLoadingCurtain(curtain: HTMLElement) {
  const bulb = curtain.querySelector<HTMLElement>("[data-curtain-bulb]")!;
  const glow = curtain.querySelector<SVGElement>("[data-curtain-glow]")!;
  const pageTransition = document.querySelector<HTMLStyleElement>("style[data-page-transition]");
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let target = "";

  const later = (run: () => void, ms: number) => timers.add(setTimeout(run, ms));
  const reset = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    delete root.dataset.curtain;
    bulb.style.opacity = glow.style.opacity = "";
    if (pageTransition) pageTransition.disabled = false;
  };

  const lift = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    // 灯泡可能只亮到一半：停在当前亮度再淡出
    const [bulbOpacity, glowOpacity] = [getComputedStyle(bulb).opacity, getComputedStyle(glow).opacity];
    bulb.style.opacity = bulbOpacity;
    glow.style.opacity = glowOpacity;
    root.dataset.curtain = "out";
    later(reset, OUT_MS);
  };

  const enter = (href: string) => {
    target = href;
    if (root.dataset.curtain === "in") return; // 盖上途中又点了别的链接：只去最后点的
    reset();
    if (pageTransition) pageTransition.disabled = true; // 幕布已经接管，不再叠加 View Transitions
    root.dataset.curtain = "in";
    const prefetch = document.createElement("link");
    prefetch.rel = "prefetch";
    prefetch.href = href;
    document.head.appendChild(prefetch);
    later(() => {
      store(() => sessionStorage, PASS_KEY, "covered");
      location.assign(target);
    }, ENTER_MS);
    later(() => store(() => sessionStorage, PASS_KEY, "lit"), LIT_MS);
    later(() => {
      store(() => sessionStorage, PASS_KEY, null);
      lift();
    }, GIVE_UP_MS);
  };

  document.addEventListener("click", (event) => {
    const href = curtainTarget(event, location);
    if (!href || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    enter(href);
  });
  // 离开时复位：从往返缓存恢复时不能还盖着
  addEventListener("pagehide", reset);

  if (root.dataset.curtain === "first") {
    const played = glow.getAnimations().map((animation) => animation.finished);
    void Promise.allSettled(played).then(() => {
      store(() => localStorage, SEEN_KEY, "1");
      if (root.dataset.curtain === "first") lift();
    });
  } else if (root.dataset.curtain) {
    lift();
  }
}
