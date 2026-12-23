// 文章列表页两侧灯泡（reader-post-list.md"两侧灯泡"、ADR-008）：原生脚本，不加载 React；物理引擎只在空间足够且要落灯泡时动态加载
import type { Pile } from "./bulb-physics";

const CONTENT_WIDTH = 896;
const GAP = 16;
const MIN_SIDE = 200;
const PER_BULB = 25;
const MAX_PER_SIDE = 20;
const FINISH_AT = 0.9; // 滚到 90% 时已全部投放
const STEP = 1000 / 60;

export function sideWidth(viewport: number): number {
  return Math.max(0, Math.floor((viewport - CONTENT_WIDTH) / 2 - GAP));
}

export function bulbsPerSide(side: number): number {
  return side < MIN_SIDE ? 0 : Math.min(MAX_PER_SIDE, Math.round(side / PER_BULB));
}

// 按滚动进度应落的数量；页面不能滚动时全部落下
export function dueCount(scrollY: number, maxScroll: number, total: number): number {
  if (maxScroll <= 0) return total;
  return Math.min(total, Math.ceil((total * Math.max(0, scrollY)) / (maxScroll * FINISH_AT)));
}

const SVG = "http://www.w3.org/2000/svg";

function createBulb(broken: boolean): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  const use = document.createElementNS(SVG, "use");
  svg.setAttribute("viewBox", "0 0 46 78");
  // 只有画出来的部分响应点击，图形外的空白穿透
  svg.setAttribute("class", "pointer-events-none absolute top-full left-0 h-[78px] w-[46px] overflow-visible");
  use.setAttribute("class", "pointer-events-auto cursor-pointer");
  svg.setAttribute("data-bulb", "");
  svg.appendChild(use);
  use.setAttribute("href", "#bulb");
  if (broken) breakBulb(svg);
  return svg;
}

function breakBulb(svg: Element): void {
  svg.setAttribute("data-broken", "");
  svg.querySelector("use")?.setAttribute("href", "#bulb-broken");
}

interface Side {
  layer: HTMLElement;
  pile: Pile | null;
  bulbs: SVGSVGElement[];
  broken: Set<number>; // 改变窗口宽度重排后仍保持破碎
}

export function bindFallingBulbs(root: HTMLElement): void {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const sides: Side[] = [...root.querySelectorAll<HTMLElement>("[data-bulb-side]")].map((layer) => ({
    layer,
    pile: null,
    bulbs: [],
    broken: new Set(),
  }));
  let physics: typeof import("./bulb-physics") | null = null;
  let loading = false;
  let width = 0; // 当前侧宽；0 为空间不足、不显示
  let total = 0;
  let due = 0; // 只增不减：往回滚不收回
  let frame = 0;
  let last = 0;
  let rest = 0;

  // 地面到视口上沿的高度：灯泡层底边吸在视口底部，页脚进入视口后停在页脚上边线
  const height = () => root.getBoundingClientRect().bottom;

  const render = ({ layer, pile, bulbs, broken }: Side) => {
    pile!.bulbs.forEach(({ x, y, angle }, i) => {
      if (!bulbs[i]) {
        bulbs[i] = createBulb(broken.has(i));
        layer.appendChild(bulbs[i]);
      }
      bulbs[i].style.transform = `translate(${(x - 23).toFixed(2)}px, ${(y - 39).toFixed(2)}px) rotate(${angle.toFixed(4)}rad)`;
    });
  };

  const tick = (now: number) => {
    // 固定步长；掉帧或切回标签页时最多补 3 步
    rest = Math.min(rest + (last ? now - last : STEP), STEP * 3);
    last = now;
    const from = height();
    for (; rest >= STEP; rest -= STEP) for (const { pile } of sides) if (!pile!.settled) pile!.advance(from);
    sides.forEach(render);
    const settled = sides.every(({ pile }) => pile!.settled);
    root.toggleAttribute("data-settled", settled);
    frame = settled ? 0 : requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const run = () => {
    for (const { pile } of sides) pile!.request(Math.min(due, total));
    if (frame) return;
    const settled = sides.every(({ pile }) => pile!.settled);
    root.toggleAttribute("data-settled", settled);
    if (settled) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };

  // 按当前侧宽重建两侧；已落下的直接摆好，不重播
  const rebuild = (dropped: number) => {
    stop();
    for (const side of sides) {
      side.layer.replaceChildren();
      side.layer.style.width = `${width}px`;
      side.bulbs = [];
      side.pile = physics && total > 0 ? physics.createPile(width) : null;
      if (side.pile && dropped > 0) {
        side.pile.settle(Math.min(dropped, total), height());
        render(side);
      }
    }
  };

  const update = async () => {
    const nextWidth = sideWidth(document.documentElement.clientWidth);
    const nextTotal = bulbsPerSide(nextWidth);
    const changed = nextWidth !== width;
    width = nextWidth;
    total = nextTotal;
    if (total === 0) {
      if (sides.some(({ pile }) => pile)) rebuild(0);
      return;
    }
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const dropped = due;
    due = Math.max(due, reduced ? total : dueCount(window.scrollY, maxScroll, total));
    if (due === 0) return;
    if (!physics) {
      if (loading) return;
      loading = true;
      try {
        physics = await import("./bulb-physics");
      } catch {
        return; // 纯装饰，加载失败就不显示；下次滚动再试
      } finally {
        loading = false;
      }
      return update();
    }
    if (changed || !sides[0].pile) rebuild(reduced ? due : sides[0].pile ? dropped : 0);
    run();
  };

  let scheduled = 0;
  const schedule = () => {
    scheduled ||= requestAnimationFrame(() => {
      scheduled = 0;
      void update();
    });
  };
  window.addEventListener("scroll", schedule, { passive: true });
  // 重排要重算整堆位置，拖动窗口时等停下再算
  let resizing = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizing);
    resizing = window.setTimeout(schedule, 150);
  });

  root.addEventListener("click", (event) => {
    const bulb = (event.target as Element).closest<SVGSVGElement>("[data-bulb]");
    const side = bulb && sides.find(({ bulbs }) => bulbs.includes(bulb));
    if (!side) return;
    side.broken.add(side.bulbs.indexOf(bulb));
    breakBulb(bulb);
  });

  void update();
}
