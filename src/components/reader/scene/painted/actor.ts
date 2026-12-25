// 首页的插画版（season-scenes.md"插画版"）：何时显示由 painted.css 按 <html> 属性决定，
// 这里按需加载会动的枝叶和居民（live.ts 与各季的清单）。减弱动效或没有 WebGL2 时用静态图（data-still）。
// 暖光画在 [data-painted-lamp]，位置写成 --lamp-x、--lamp-y、--lamp-k，静态图也靠它照亮
import type { SceneActor, Stage } from "../types";
import type { Cast, Live } from "./live";

const DIM = 0.07; // 灯在文字上时剩多少
const CLEAR = 190; // 离文字这么远才全亮

export function createPainted(root: HTMLElement, loadCast: () => Promise<{ cast: Cast }>): SceneActor {
  let live: Live | null = null;
  let loading = false;
  let failed = false;
  let visible = true;
  let lit = "";
  let measured: Stage["avoid"] | null = null;
  let origin = { left: 0, top: 0 };
  let texts: Stage["avoid"] = []; // 文字区，加上顶栏左右两组文字

  const release = () => {
    live?.destroy();
    live = null;
  };
  const fallBack = () => {
    failed = true;
    release();
    root.setAttribute("data-still", "");
  };
  // 灯靠近文字就暗下来，免得压住字
  const measure = ({ avoid, width }: Stage) => {
    origin = root.getBoundingClientRect();
    const items = [...document.querySelectorAll("[data-site-header] :is(a, button)")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.bottom > 0);
    const union = (list: DOMRect[]) => (list.length ? [{ left: Math.min(...list.map((r) => r.left)), top: Math.min(...list.map((r) => r.top)), right: Math.max(...list.map((r) => r.right)), bottom: Math.max(...list.map((r) => r.bottom)) }] : []);
    texts = [...avoid, ...union(items.filter((r) => r.left < width / 2)), ...union(items.filter((r) => r.left >= width / 2))];
  };
  const shine = ({ light }: Stage) => {
    const away = Math.min(Infinity, ...texts.map((r) => Math.hypot(Math.max(r.left - light.x, 0, light.x - r.right), Math.max(r.top - light.y, 0, light.y - r.bottom))));
    return { x: light.x, y: light.y, strength: light.strength * (DIM + (1 - DIM) * Math.min(1, away / CLEAR) ** 2) };
  };
  const place = ({ x, y, strength }: ReturnType<typeof shine>) => {
    const next = [x - origin.left, y - origin.top].map((v) => `${v.toFixed(1)}px`);
    if (lit === (lit = [...next, strength.toFixed(2)].join())) return;
    root.style.setProperty("--lamp-x", next[0]);
    root.style.setProperty("--lamp-y", next[1]);
    root.style.setProperty("--lamp-k", strength.toFixed(2));
  };
  const load = async (stage: Stage) => {
    if (loading || failed || live) return;
    loading = true;
    try {
      const [{ createLive }, { cast }] = await Promise.all([import("./live"), loadCast()]);
      const made = await createLive(root, cast, stage.look, fallBack);
      if (!made) fallBack();
      else if (stage.reduced) made.destroy();
      else {
        live = made;
        if (root.offsetWidth) live.change(stage.look, true); // 加载期间又换了组合
      }
    } catch {
      root.querySelector("canvas")?.remove();
      fallBack();
    }
    loading = false;
  };

  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(root.querySelector("[data-painted-right]")!);
  new ResizeObserver(() => root.offsetWidth && live?.layout()).observe(root);

  return {
    change(stage, from) {
      if (stage.reduced) release();
      else if (live) live.change(stage.look, from?.scheme !== stage.look.scheme);
      else void load(stage);
    },
    frame(stage, seconds) {
      if (stage.reduced && live) release();
      else if (!stage.reduced && !live) void load(stage);
      if (measured !== (measured = stage.avoid)) measure(stage); // 滚动、换尺寸时文字区会重新量，跟着量一次
      const light = shine(stage);
      place(light);
      if (live && (visible || live.full)) live.frame(seconds, { pointer: stage.pointer, avoid: texts, light, origin });
    },
    tap(_, x, y) {
      live?.tap(x, y);
    },
  };
}
