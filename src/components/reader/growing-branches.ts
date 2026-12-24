// 文章详情页两侧树枝（reader-post-detail.md"两侧树枝"、ADR-008）：原生脚本，不加载 React。
// 只在页面脚本里测量和绘制；生长、展开由 GrowingBranches.astro 的 CSS 动画完成，长好后没有持续开销
import { bend, createSpring, stepSpring, swayLimits, type Spring, type SwayLimit } from "./branch-sway";
import { growBranches, leavesDue, nearestLeaves, seeded, smooth, type Blocked, type Branch, type Leaf } from "./branches";
import { progressOf } from "./reading";

const WIDE = "(min-width: 1280px)";
const MIN_SIDE = 140;
const CLEARANCE = 24; // 与侧栏文字的距离，大于最长的叶子
const STAGGER = 60; // 同一批叶子依次错开
const MAX_WAIT = 1500;
const GROW_MS = 900;
const TOUCH = 70; // 鼠标影响范围
const SHAKE = 180; // 落叶时跟着晃的范围
const FULL_FALL = 5000; // 从视口顶部落到底部的时间
const STIFFNESS = [4.6, 6.8, 9.5]; // 主枝、一级、二级分枝：越细荡得越快
const GALE = 1100; // 滚动速度（px/s）到这个量级，枝条接近弯到头
const LEAF_LAG = 0.22; // 叶子落后于枝条转动的时间（秒）
const CLICKABLE = "article, header, footer, a, button, input, select, textarea, label, [role], [tabindex], [data-side-text]";
const SVG = "http://www.w3.org/2000/svg";
const BLADE = "M0 0C4-5 11-6 16 0C11 6 4 5 0 0Z";

interface Sprout extends Leaf {
  node: SVGGElement;
  blade: SVGGElement;
  readyAt: number; // 展开完成的时间；0 为还没长出，Infinity 为已脱落、等着重新长
  restAt: number; // 晃完的时间
}
interface Stem extends Branch {
  node: SVGPathElement;
  limit: SwayLimit;
  spring: Spring;
}
interface Side {
  layer: SVGSVGElement;
  mirrored: boolean;
  stems: Stem[];
  sprouts: Sprout[];
}

function draw<K extends "g" | "path">(name: K, attributes: Record<string, string>, parent: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.appendChild(node);
  return node;
}

const placed = ({ size }: Leaf, x: number, y: number, angle: number) =>
  `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${(size / 16).toFixed(2)})`;

export function bindGrowingBranches(root: HTMLElement): void {
  const paper = document.querySelector<HTMLElement>("main article");
  const content = document.getElementById("article-content");
  if (!paper || !content) return;
  const html = document.documentElement;
  const wide = window.matchMedia(WIDE);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sides: Side[] = [...root.querySelectorAll<SVGSVGElement>("[data-branch-side]")].map((layer) => ({
    layer,
    mirrored: layer.dataset.branchSide === "right",
    stems: [],
    sprouts: [],
  }));
  let begun = 0; // 开始生长的时间；0 为还没画过
  let furthest = 0; // 读到过的最远进度：往回滚不收回
  let drawnFor = "";

  const sprout = (leaf: Sprout, delay: number, still = false) => {
    if (leaf.readyAt) return;
    leaf.readyAt = performance.now() + (still ? 0 : delay + GROW_MS);
    if (still) leaf.node.setAttribute("data-still", "");
    else leaf.blade.style.animationDelay = `${Math.round(delay)}ms`;
    leaf.node.setAttribute("data-out", "");
  };

  const release = (still = false) => {
    const { top, height } = content.getBoundingClientRect();
    furthest = Math.max(furthest, reduced.matches ? 100 : progressOf(window.scrollY, top + window.scrollY, height, window.innerHeight));
    const elapsed = performance.now() - begun;
    for (const { sprouts } of sides) {
      let batch = 0;
      for (const leaf of sprouts.slice(0, leavesDue(furthest, sprouts.length))) {
        if (leaf.readyAt) continue;
        sprout(leaf, Math.max(0, leaf.at * 1000 - elapsed) + Math.min(MAX_WAIT, batch++ * STAGGER), still || reduced.matches);
      }
    }
  };

  // 侧栏文字占的区域（换算成从屏幕边缘算起）：sticky 之前位置最低，按那时的下沿避让
  const textArea = (side: Side, width: number, viewport: number, top: number): Blocked | null => {
    for (const text of document.querySelectorAll<HTMLElement>("[data-side-text]")) {
      const rect = text.getBoundingClientRect();
      if (rect.width === 0 || rect.left > paper.getBoundingClientRect().left !== side.mirrored) continue;
      const [x0, x1] = side.mirrored ? [viewport - rect.right, viewport - rect.left] : [rect.left, rect.right];
      return { x0: x0 - CLEARANCE, x1: Math.min(width, x1 + CLEARANCE), bottom: top + rect.height + CLEARANCE };
    }
    return null;
  };

  const rebuild = () => {
    const viewport = html.clientWidth;
    const height = window.innerHeight;
    const size = wide.matches ? `${viewport}×${height}` : "";
    if (size === drawnFor) return;
    drawnFor = size;
    const still = begun > 0 || reduced.matches; // 改变窗口大小后直接摆好，不重播
    begun ||= performance.now();
    const rect = paper.getBoundingClientRect();
    for (const side of sides) {
      const { layer, mirrored } = side;
      layer.replaceChildren();
      side.stems = [];
      side.sprouts = [];
      const width = mirrored ? viewport - rect.right : rect.left;
      if (!size || width < MIN_SIDE) continue;
      const blocked = textArea(side, width, viewport, rect.top + window.scrollY);
      const plant = growBranches(width, height, blocked, seeded(location.pathname + layer.dataset.branchSide));
      const canvas = draw("g", mirrored ? { transform: `translate(${viewport} 0) scale(-1 1)` } : {}, layer);
      const text = blocked && { x0: blocked.x0 + CLEARANCE, x1: blocked.x1 - CLEARANCE, bottom: blocked.bottom - CLEARANCE };
      const limits = swayLimits(plant, text, width);
      side.stems = plant.branches.map((branch, i) => {
        const { d, width: stroke, at, duration } = branch;
        const stem = draw("path", { d, "data-branch": "", "stroke-width": String(stroke), pathLength: "1" }, canvas);
        if (still) stem.setAttribute("data-still", "");
        else stem.style.animation = `branch-grow ${duration.toFixed(2)}s linear ${at.toFixed(2)}s both`;
        return { ...branch, node: stem, limit: limits[i], spring: createSpring(STIFFNESS[branch.depth] * (0.88 + Math.random() * 0.24)) };
      });
      side.sprouts = plant.leaves.map((leaf) => {
        const node = draw("g", { transform: placed(leaf, leaf.x, leaf.y, leaf.angle), "data-leaf": String(leaf.tone) }, canvas);
        const blade = draw("g", { class: "blade" }, node);
        draw("path", { d: BLADE }, blade);
        draw("path", { d: "M0 0H12", class: "vein" }, blade);
        return { ...leaf, node, blade, readyAt: 0, restAt: 0 };
      });
    }
    release(still);
  };

  // 滚动时摇摆：滚动速度当作风，每根枝条一个弹簧；停稳后恢复原形状并停止逐帧计算
  let swinging = 0;
  let lastTime = 0;
  let lastScroll = window.scrollY;
  let wind = 0;
  const shape = (angles: (stem: Stem) => number, seconds: number) => {
    for (const { stems, sprouts } of sides) {
      const before = stems.map(({ spring, limit }) => bentBy(spring.angle, limit));
      const now = stems.map(angles);
      const poses = bend(stems, now);
      stems.forEach(({ node, d }, i) => node.setAttribute("d", seconds ? smooth(poses[i].points) : d));
      for (const leaf of sprouts) {
        const { points, turns } = poses[leaf.branch];
        const [x, y] = points[leaf.step];
        const pace = seconds ? (now[leaf.branch] - before[leaf.branch]) / seconds : 0;
        const lag = Math.max(-22, Math.min(22, pace * LEAF_LAG)) * (leaf.size / 15);
        leaf.node.setAttribute("transform", placed(leaf, x, y, leaf.angle + turns[leaf.step] - lag));
      }
    }
  };
  const bentBy = (push: number, { up, down }: SwayLimit) => (push > 0 ? up * Math.tanh(push) : down * Math.tanh(-push));
  const swing = (time: number) => {
    const seconds = Math.min(1 / 2, Math.max(1 / 240, (time - lastTime) / 1000)); // 掉帧时也按真实时间推进，不变成慢动作
    lastTime = time;
    const speed = (window.scrollY - lastScroll) / seconds;
    lastScroll = window.scrollY;
    wind += (speed - wind) * (1 - Math.exp(-seconds * 14));
    const push = Math.tanh(wind / GALE);
    const springs = sides.flatMap(({ stems }) => stems.map(({ spring }) => spring));
    const still = reduced.matches || (Math.abs(push) < 0.002 && springs.every(({ angle, velocity }) => Math.abs(angle) < 0.008 && Math.abs(velocity) < 0.04));
    if (still) {
      swinging = 0;
      wind = 0;
      for (const spring of springs) spring.angle = spring.velocity = 0;
      shape(() => 0, 0);
      root.removeAttribute("data-swaying");
      return;
    }
    shape(({ spring, limit }) => bentBy(stepSpring(spring, push, seconds), limit), seconds);
    swinging = requestAnimationFrame(swing);
  };
  const startSwing = () => {
    if (swinging || reduced.matches || !sides.some(({ stems }) => stems.length)) return;
    lastTime = performance.now();
    root.setAttribute("data-swaying", "");
    swinging = requestAnimationFrame(swing);
  };

  let frame = 0;
  window.addEventListener(
    "scroll",
    () => {
      if (!begun) return;
      startSwing();
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        release();
      });
    },
    { passive: true },
  );

  let resizing = 0;
  window.addEventListener("resize", () => {
    if (!begun) return;
    clearTimeout(resizing);
    resizing = window.setTimeout(rebuild, 150);
  });

  // 鼠标经过：附近没长出的提前长出，长好的晃一下
  let pointer: { x: number; y: number } | null = null;
  let touching = 0;
  const sway = (leaf: Sprout, x: number, now: number) => {
    if (now < Math.max(leaf.readyAt, leaf.restAt)) return;
    leaf.restAt = now + GROW_MS;
    const swing = leaf.x > x ? 16 : -16;
    leaf.blade.animate(
      [0, swing, -swing * 0.6, swing * 0.3, 0].map((angle) => ({ transform: `rotate(${angle}deg)` })),
      { duration: GROW_MS, easing: "ease-in-out" },
    );
  };
  const touch = () => {
    touching = 0;
    if (!pointer || reduced.matches) return;
    const now = performance.now();
    for (const { mirrored, sprouts } of sides) {
      const x = mirrored ? html.clientWidth - pointer.x : pointer.x;
      for (const leaf of sprouts) {
        if (Math.abs(leaf.x - x) > TOUCH || Math.hypot(leaf.x - x, leaf.y - pointer.y) > TOUCH) continue;
        if (!leaf.readyAt) {
          if (now - begun > leaf.at * 1000) sprout(leaf, Math.random() * 240);
        } else sway(leaf, x, now);
      }
    }
  };
  document.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      touching ||= requestAnimationFrame(touch);
    },
    { passive: true },
  );

  // 点两侧空白处：附近的叶子飘落，落地后原处重新长出
  const fall = (leaf: Sprout, delay: number) => {
    const faller = document.createElementNS(SVG, "g");
    faller.setAttribute("data-falling", "");
    const copy = leaf.node.cloneNode(true) as SVGGElement;
    copy.setAttribute("data-still", "");
    faller.appendChild(copy);
    leaf.node.parentNode!.appendChild(faller);

    leaf.readyAt = Infinity;
    leaf.blade.getAnimations().forEach((animation) => animation.cancel());
    leaf.node.removeAttribute("data-out");
    leaf.node.removeAttribute("data-still");

    const depth = window.innerHeight - leaf.y + leaf.size;
    const duration = 1400 + (FULL_FALL - 1400) * (depth / window.innerHeight);
    const drift = (Math.random() * 2 - 1) * 50;
    const reach = 14 + Math.random() * 18; // 左右飘摆的幅度
    const side = Math.random() < 0.5 ? 1 : -1;
    const swings = (duration / (1100 + Math.random() * 500)) * Math.PI * 2;
    const flips = (duration / (1200 + Math.random() * 2000)) * Math.PI * 2; // 每片翻得快慢不同
    const steps = Math.ceil(duration / 90);
    const path: Keyframe[] = [];
    const turn: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const loose = Math.min(1, p * 5); // 刚脱落时幅度从零开始
      const x = drift * p + side * Math.sin(swings * p) * reach * loose;
      path.push({ transform: `translate(${x.toFixed(1)}px, ${(depth * p ** 1.2).toFixed(1)}px)`, opacity: Math.min(1, (1 - p) * 6) });
      const angle = side * (Math.cos(swings * p) * 38 * loose + 90 * p);
      turn.push({ transform: `rotate(${angle.toFixed(1)}deg) scaleY(${(1 - loose * (0.5 - 0.5 * Math.cos(flips * p)) * 0.6).toFixed(2)})` });
    }
    const timing: KeyframeAnimationOptions = { duration, delay, fill: "both" };
    copy.querySelector(".blade")!.animate(turn, timing);
    faller.animate(path, timing).onfinish = () => {
      faller.remove();
      window.setTimeout(
        () => {
          leaf.readyAt = 0;
          sprout(leaf, 0);
        },
        1000 + Math.random() * 2000,
      );
    };
  };

  // 拖动（选字）松手也会触发 click，按下与松开离得远的不算
  let pressed = { x: 0, y: 0 };
  const blank = (target: EventTarget | null) => target instanceof Element && !target.closest(CLICKABLE);
  document.addEventListener("mousedown", (event) => {
    pressed = { x: event.clientX, y: event.clientY };
    if (event.detail > 1 && wide.matches && blank(event.target)) event.preventDefault(); // 连点空白处不选中旁边的文字
  });
  document.addEventListener("click", (event) => {
    const { clientX, clientY } = event;
    if (reduced.matches || event.defaultPrevented || !blank(event.target) || Math.hypot(clientX - pressed.x, clientY - pressed.y) > 6) return;
    const right = clientX > html.clientWidth / 2;
    const x = right ? html.clientWidth - clientX : clientX;
    const now = performance.now();
    for (const { mirrored, sprouts } of sides) {
      if (mirrored !== right) continue;
      nearestLeaves(
        sprouts.filter(({ readyAt }) => readyAt && readyAt <= now),
        x,
        clientY,
      ).forEach((leaf, i) => fall(leaf, i * 45 + Math.random() * 40));
      for (const leaf of sprouts) if (leaf.readyAt && Math.hypot(leaf.x - x, leaf.y - clientY) <= SHAKE) sway(leaf, x, now);
    }
  });

  rebuild();
}
