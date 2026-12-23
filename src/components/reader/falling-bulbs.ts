// 文章列表页两侧灯泡（reader-post-list.md"两侧灯泡"、ADR-008）：原生脚本，不加载 React；物理引擎只在空间足够且要落灯泡时动态加载
import { bindBlackout } from "./blackout";
import type { BulbState, Pile } from "./bulb-physics";

const CONTENT_WIDTH = 896;
const GAP = 16;
const MIN_SIDE = 200;
const PER_BULB = 25;
const MAX_PER_SIDE = 20;
const FINISH_AT = 0.9; // 滚到 90% 时已全部投放
const STEP = 1000 / 60;
// 连锁碎裂：图形中心相距 CHAIN_REACH 以内算挨着，40 个灯泡约点 12 下全碎
const CHAIN_REACH = 70;
const CHAIN_CHANCE = 0.55;
const CHAIN_DELAY = 90;
const COLOURS = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"]; // tokens.css --bulb-glass-* / --bulb-filament-*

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

// 从 start 开始逐层传给挨着的、没碎的灯泡；depth 是第几层，用来依次播放
export function chain(start: number, near: (index: number) => number[], broken: ReadonlySet<number>, random: () => number = Math.random) {
  const hits = [{ index: start, depth: 0 }];
  const seen = new Set([...broken, start]);
  for (const { index, depth } of hits)
    for (const other of near(index)) {
      if (seen.has(other) || random() >= CHAIN_CHANCE) continue;
      seen.add(other);
      hits.push({ index: other, depth: depth + 1 });
    }
  return hits;
}

function nearby(bulbs: BulbState[], index: number): number[] {
  const { x, y } = bulbs[index];
  return bulbs.flatMap((bulb, i) => (i !== index && Math.hypot(bulb.x - x, bulb.y - y) < CHAIN_REACH ? [i] : []));
}

const SVG = "http://www.w3.org/2000/svg";

function createBulb(broken: boolean, colour?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  const use = document.createElementNS(SVG, "use");
  svg.setAttribute("viewBox", "0 0 46 78");
  // 只有画出来的部分响应点击，图形外的空白穿透
  svg.setAttribute("class", "pointer-events-none absolute top-full left-0 h-[78px] w-[46px] overflow-visible");
  use.setAttribute("class", "pointer-events-auto cursor-pointer");
  svg.setAttribute("data-bulb", "");
  svg.appendChild(use);
  use.setAttribute("href", "#bulb");
  if (colour) {
    svg.dataset.colour = colour;
    svg.style.setProperty("--bulb-glass", `var(--bulb-glass-${colour})`);
    svg.style.setProperty("--filament-on", `var(--bulb-filament-${colour})`); // 停电时要能熄灭，见 blackout.css
  }
  if (broken) breakBulb(svg);
  return svg;
}

function breakBulb(svg: SVGSVGElement): void {
  svg.setAttribute("data-broken", "");
  // 碎后玻璃变成页面底色：暗色主题下深色灯丝会融进背景，改用玻璃色
  const { colour } = svg.dataset;
  if (colour) svg.style.setProperty("--filament-on", `light-dark(var(--bulb-filament-${colour}), var(--bulb-glass-${colour}))`);
  svg.querySelector("use")?.setAttribute("href", "#bulb-broken");
}

interface Side {
  layer: HTMLElement;
  pile: Pile | null;
  bulbs: SVGSVGElement[];
  broken: Set<number>; // 改变窗口宽度重排后仍保持破碎
  colours: string[]; // 停电恢复后的彩色玻璃；空为默认蓝色
}

export function bindFallingBulbs(root: HTMLElement): void {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const sides: Side[] = [...root.querySelectorAll<HTMLElement>("[data-bulb-side]")].map((layer) => ({
    layer,
    pile: null,
    bulbs: [],
    broken: new Set(),
    colours: [],
  }));
  let physics: typeof import("./bulb-physics") | null = null;
  let loading = false;
  let width = 0; // 当前侧宽；0 为空间不足、不显示
  let total = 0;
  let due = 0; // 只增不减：往回滚不收回
  let scrollY = window.scrollY;
  let scrolled = false; // 有新的滚动，还没弹起过灯泡
  let frame = 0;
  let last = 0;
  let rest = 0;

  const render = ({ layer, pile, bulbs, broken, colours }: Side) => {
    pile!.bulbs.forEach(({ x, y, angle }, i) => {
      if (!bulbs[i]) {
        bulbs[i] = createBulb(broken.has(i), colours[i]);
        layer.appendChild(bulbs[i]);
      }
      bulbs[i].style.transform = `translate(${(x - 23).toFixed(2)}px, ${(y - 39).toFixed(2)}px) rotate(${angle.toFixed(4)}rad)`;
    });
  };

  const tick = (now: number) => {
    // 固定步长；掉帧或切回标签页时最多补 3 步
    rest = Math.min(rest + (last ? now - last : STEP), STEP * 3);
    last = now;
    const from = window.innerHeight; // 灯泡层固定在视口底部，从视口上沿外投放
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
        side.pile.settle(Math.min(dropped, total), window.innerHeight);
        render(side);
      }
    }
  };

  // 停电恢复：碎灯泡清走，重新落下同样数量的彩色灯泡
  const scene = document.querySelector<HTMLElement>("[data-blackout]");
  const blackout =
    scene &&
    bindBlackout(scene, reduced, () => {
      root.removeAttribute("data-dark");
      for (const side of sides) {
        side.broken.clear();
        side.colours = Array.from({ length: MAX_PER_SIDE }, () => COLOURS[Math.floor(Math.random() * COLOURS.length)]);
      }
      if (total === 0) return;
      rebuild(reduced ? total : 0);
      run();
    });

  const update = async () => {
    const nextWidth = sideWidth(document.documentElement.clientWidth);
    const nextTotal = bulbsPerSide(nextWidth);
    const changed = nextWidth !== width;
    width = nextWidth;
    total = nextTotal;
    if (total === 0) {
      blackout?.restore();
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
    if (scrolled && !reduced) sides.forEach(({ pile }) => pile!.toss());
    scrolled = false;
    run();
  };

  let scheduled = 0;
  const schedule = () => {
    scheduled ||= requestAnimationFrame(() => {
      scheduled = 0;
      void update();
    });
  };
  window.addEventListener(
    "scroll",
    () => {
      scrolled ||= window.scrollY !== scrollY;
      scrollY = window.scrollY;
      schedule();
    },
    { passive: true },
  );
  // 重排要重算整堆位置，拖动窗口时等停下再算
  let resizing = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizing);
    resizing = window.setTimeout(schedule, 150);
  });

  root.addEventListener("click", (event) => {
    const bulb = (event.target as Element).closest<SVGSVGElement>("[data-bulb]");
    const side = bulb && sides.find(({ bulbs }) => bulbs.includes(bulb));
    const start = side ? side.bulbs.indexOf(bulb) : -1;
    if (!side || side.broken.has(start)) return;
    const { bulbs } = side.pile!;
    const hits = chain(start, (i) => nearby(bulbs, i), side.broken);
    for (const { index, depth } of hits) {
      side.broken.add(index);
      const crack = () => side.broken.has(index) && side.bulbs[index] && breakBulb(side.bulbs[index]);
      if (depth === 0 || reduced) crack();
      else setTimeout(crack, depth * CHAIN_DELAY);
    }
    // 全部落下且全碎 → 停电，等最后一层碎完
    if (!sides.every(({ broken, bulbs }) => bulbs.length >= total && bulbs.every((_, i) => broken.has(i)))) return;
    setTimeout(
      () => {
        if (total === 0) return;
        root.setAttribute("data-dark", "");
        blackout?.start(event.clientX, event.clientY);
      },
      reduced ? 0 : hits.at(-1)!.depth * CHAIN_DELAY,
    );
  });

  void update();
}
