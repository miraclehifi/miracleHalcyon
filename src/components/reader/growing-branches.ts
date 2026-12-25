// 首页与文章详情页两侧的树枝（reader-post-detail.md"两侧树枝"、season-scenes.md、ADR-008）：原生脚本，不加载 React。
// 只在页面脚本里测量和绘制；生长、展开由 GrowingBranches.astro 的 CSS 动画完成，长好后没有持续开销
import { AMBIENCE_EVENT, type Season } from "../../lib/reader/ambience";
import { foliage, type Foliage } from "./branch-foliage";
import { PETAL_SHAPE, type Shape } from "./branch-shapes";
import { bend, createSpring, stepSpring, swayLimits, type Pose, type Spring, type SwayLimit } from "./branch-sway";
import { bark, girth, growBranches, growHomeBranches, leavesDue, nearestLeaves, perchSpots, seeded, smooth, type Blocked, type Branch, type Leaf, type PerchSpot, type Plant } from "./branches";
import { progressOf } from "./reading";
import { onBlankClick } from "./scene/blank";
import type { BranchControl } from "./scene/types";

const WIDE = "(min-width: 1280px)";
const MIN_SIDE = 140;
const HOME_WIDTH = 400; // 首页枝条伸到离屏幕边缘多远（设计稿 01–16），宽屏上不再变大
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
const SHED_MS = 900; // 换季：旧叶落完
const SPREAD_MS = 350; // 换季：新叶依次错开的总时长
const REGROW_MS = 550; // 换季：每片新叶展开
const BREATH_MS = 200; // 超过这么久没有再吹，风就停
const PALETTE = ["--leaf", "--leaf-lime", "--leaf-mint", "--leaf-vein", "--branch"];
const SVG = "http://www.w3.org/2000/svg";

interface Sprout extends Foliage {
  node: SVGGElement;
  blade: SVGGElement;
  startAt: number; // 开始展开的时间
  readyAt: number; // 展开完成的时间；0 为还没长出，Infinity 为已脱落
  restAt: number; // 晃完的时间
}
interface Stem extends Branch {
  node: SVGPathElement;
  wood: SVGPathElement;
  limit: SwayLimit;
  spring: Spring;
}
interface Side {
  layer: SVGSVGElement;
  mirrored: boolean;
  plant: Plant;
  text: Blocked | null;
  width: number;
  canvas: SVGGElement | null;
  stems: Stem[];
  poses: Pose[]; // 当前的姿态；空为原形状
  perches: PerchSpot[];
  crown: SVGGElement | null; // 装着全部叶子
  leaving: SVGGElement | null; // 正在退场的上一季
  sprouts: Sprout[];
  bare: Set<number>; // 秋天点落的叶子（序号），本次访问不再长回
}

function draw<K extends "g" | "path">(name: K, attributes: Record<string, string>, parent: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.appendChild(node);
  return node;
}
const paint = (shape: Shape, blade: Element) => {
  for (const { role, d } of shape) draw("path", { d, class: role }, blade);
};

const placed = ({ size }: Leaf, x: number, y: number, angle: number) =>
  `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${(size / 16).toFixed(2)})`;

export function bindGrowingBranches(root: HTMLElement): BranchControl | null {
  const content = document.getElementById("article-content"); // 首页没有正文：叶子直接长满
  const paper = document.querySelector<HTMLElement>(content ? "main article" : "[data-scene-avoid]");
  if (!paper) return null;
  const html = document.documentElement;
  const wide = window.matchMedia(WIDE);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sides: Side[] = [...root.querySelectorAll<SVGSVGElement>("[data-branch-side]")].map((layer) => ({
    layer,
    mirrored: layer.dataset.branchSide === "right",
    plant: { branches: [], leaves: [] },
    text: null,
    width: 0,
    canvas: null,
    stems: [],
    poses: [],
    perches: [],
    crown: null,
    leaving: null,
    sprouts: [],
    bare: new Set(),
  }));
  const seasonNow = () => (html.dataset.ambience === "off" ? null : (html.dataset.season as Season));
  let season = seasonNow();
  let palette = new Map<string, string>(); // 当季颜色：换季时旧叶仍用原来的颜色落下
  let begun = 0; // 开始生长的时间；0 为还没画过
  let furthest = 0; // 读到过的最远进度：往回滚不收回
  let drawnFor = "";
  let viewport = 0; // 摆放时的视口宽：逐帧调用的地方不再测量
  let ground = 0; // 落叶落到这里；首页为页脚上边线

  const readPalette = () => {
    const style = getComputedStyle(html);
    palette = new Map(PALETTE.map((name) => [name, style.getPropertyValue(name)]));
  };

  const sprout = (leaf: Sprout, delay: number, still = false, grow = GROW_MS) => {
    if (leaf.readyAt) return;
    leaf.startAt = performance.now() + (still ? 0 : delay);
    leaf.readyAt = leaf.startAt + (still ? 0 : grow);
    if (still) leaf.node.setAttribute("data-still", "");
    else {
      leaf.blade.style.animationDelay = `${Math.round(delay)}ms`;
      leaf.blade.style.animationDuration = `${grow}ms`;
    }
    leaf.node.setAttribute("data-out", "");
  };

  const release = (still = false, turning = false) => {
    if (content) {
      const { top, height } = content.getBoundingClientRect();
      furthest = Math.max(furthest, reduced.matches ? 100 : progressOf(window.scrollY, top + window.scrollY, height, window.innerHeight));
    } else furthest = 100;
    const elapsed = performance.now() - begun;
    for (const { sprouts, bare } of sides) {
      let batch = 0;
      const due = leavesDue(furthest, sprouts.length);
      sprouts.slice(0, due).forEach((leaf, i) => {
        if (leaf.readyAt || (season === "autumn" && bare.has(i))) return;
        const wait = turning ? SHED_MS * 0.65 + (SPREAD_MS * i) / due : Math.min(MAX_WAIT, batch++ * STAGGER);
        const reached = Math.max(0, leaf.at * 1000 - elapsed);
        sprout(leaf, turning ? Math.max(reached, wait) : reached + wait, still || reduced.matches, turning ? REGROW_MS : GROW_MS);
      });
    }
  };

  // 侧栏文字占的区域（换算成从屏幕边缘算起）：sticky 之前位置最低，按那时的下沿避让。首页避开顶栏
  const textArea = (side: Side, width: number, top: number): Blocked | null => {
    if (!content) {
      const header = document.querySelector("[data-site-header]")!.getBoundingClientRect();
      return { x0: -CLEARANCE, x1: width, bottom: header.bottom + window.scrollY + CLEARANCE };
    }
    for (const text of document.querySelectorAll<HTMLElement>("[data-side-text]")) {
      const rect = text.getBoundingClientRect();
      if (rect.width === 0 || rect.left > paper.getBoundingClientRect().left !== side.mirrored) continue;
      const [x0, x1] = side.mirrored ? [viewport - rect.right, viewport - rect.left] : [rect.left, rect.right];
      return { x0: x0 - CLEARANCE, x1: Math.min(width, x1 + CLEARANCE), bottom: top + rect.height + CLEARANCE };
    }
    return null;
  };

  // 给枝条换上当季的叶子，都还没长出
  const dress = (side: Side) => {
    if (!side.canvas) return;
    const { plant, text, width } = side;
    const crown = draw("g", { "data-crown": season ?? "plain" }, side.canvas);
    side.crown = crown;
    side.sprouts = foliage(plant, season, seeded(location.pathname + side.layer.dataset.branchSide + season), { perches: side.perches, text, width }).map((leaf) => {
      const node = draw("g", { transform: placed(leaf, leaf.x, leaf.y, leaf.angle), "data-leaf": String(leaf.tone), "data-kind": leaf.kind }, crown);
      const blade = draw("g", { class: "blade" }, node);
      paint(leaf.shape, blade);
      return { ...leaf, node, blade, startAt: 0, readyAt: 0, restAt: 0 };
    });
    const limits = swayLimits({ branches: plant.branches, leaves: side.sprouts }, text, width);
    side.stems.forEach((stem, i) => (stem.limit = limits[i]));
  };

  const rebuild = () => {
    viewport = html.clientWidth;
    const footer = document.querySelector("body > footer")?.getBoundingClientRect().top ?? Infinity;
    ground = content ? window.innerHeight : Math.round(Math.min(window.innerHeight, footer + window.scrollY));
    const hidden = !content && !season; // 首页关掉总开关后整层不显示
    const size = wide.matches && !hidden ? `${viewport}×${ground}` : "";
    if (size === drawnFor) return;
    drawnFor = size;
    if (hidden) begun = 0; // 再打开时重新长出来
    const still = begun > 0 || reduced.matches; // 改变窗口大小后直接摆好，不重播
    begun ||= performance.now();
    const rect = paper.getBoundingClientRect();
    for (const side of sides) {
      const { layer, mirrored } = side;
      layer.replaceChildren();
      side.width = mirrored ? viewport - rect.right : rect.left;
      if (!content) side.width = Math.min(HOME_WIDTH, side.width);
      Object.assign(side, { stems: [], sprouts: [], poses: [], perches: [], canvas: null, crown: null, leaving: null });
      if (!size || side.width < MIN_SIDE) continue;
      const { width } = side;
      const blocked = textArea(side, width, rect.top + window.scrollY);
      side.text = blocked && { x0: blocked.x0 + CLEARANCE, x1: blocked.x1 - CLEARANCE, bottom: blocked.bottom - CLEARANCE };
      side.plant = content
        ? growBranches(width, ground, blocked, seeded(location.pathname + layer.dataset.branchSide))
        : growHomeBranches(width, ground, blocked, mirrored ? "right" : "left");
      side.perches = perchSpots(side.plant.branches, side.text, width, ground);
      const canvas = (side.canvas = draw("g", mirrored ? { transform: `translate(${viewport} 0) scale(-1 1)` } : {}, layer));
      side.stems = side.plant.branches.map((branch) => {
        const { d, points, depth, width: stroke, at, duration } = branch;
        const node = draw("path", { d, "data-branch": "", "stroke-width": String(stroke), pathLength: "1" }, canvas);
        const wood = draw("path", { d: bark(points, depth), "data-bark": "" }, canvas); // 细线先长到头，再慢慢长粗
        if (still) for (const path of [node, wood]) path.setAttribute("data-still", "");
        else {
          node.style.animation = `branch-grow ${duration.toFixed(2)}s linear ${at.toFixed(2)}s both`;
          wood.style.animationDelay = `${(at + duration * 0.8).toFixed(2)}s`;
        }
        const spring = createSpring(STIFFNESS[depth] * (0.88 + Math.random() * 0.24));
        return { ...branch, node, wood, limit: { up: 0, down: 0 }, spring };
      });
      dress(side);
    }
    release(still);
  };

  // 换季、开关总开关：旧叶带着原来的颜色落下淡出，新叶随后长出；枝条不动。上一次还没落完的直接去掉，不会堆积
  const shed = (side: Side) => {
    side.leaving?.remove();
    const { crown, sprouts } = side;
    side.leaving = reduced.matches ? null : crown;
    if (!crown) return;
    if (reduced.matches) {
      crown.remove();
      return;
    }
    crown.setAttribute("data-shedding", "");
    for (const [name, value] of palette) crown.style.setProperty(name, value);
    const now = performance.now();
    for (const { node, blade, kind, startAt, readyAt } of sprouts) {
      if (!readyAt || readyAt === Infinity || startAt > now) {
        node.remove();
        continue;
      }
      const delay = Math.random() * SHED_MS * 0.3;
      const timing: KeyframeAnimationOptions = { duration: SHED_MS * (0.55 + Math.random() * 0.15), delay, fill: "both" };
      const drift = (Math.random() * 2 - 1) * 26;
      const depth = 60 + Math.random() * 70;
      node.animate(
        [
          { translate: "0px 0px", opacity: 1, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" },
          { translate: `${drift * 0.5}px ${depth * 0.4}px`, opacity: 0.9, offset: 0.55 },
          { translate: `${drift}px ${depth}px`, opacity: 0 },
        ],
        timing,
      );
      if (kind !== "drift") blade.animate([{ transform: "none" }, { transform: `rotate(${((Math.random() * 2 - 1) * 90).toFixed(0)}deg)` }], timing);
    }
    window.setTimeout(() => crown.remove(), SHED_MS);
  };
  const turn = () => {
    const next = seasonNow();
    if (next === season) {
      readPalette();
      return;
    }
    const replant = !content && (!next || !season);
    season = next;
    if (replant) rebuild();
    else {
      for (const side of sides) {
        shed(side);
        dress(side);
      }
      root.toggleAttribute("data-turning", !reduced.matches); // 枝条颜色跟着渐变
      clearTimeout(turned);
      turned = window.setTimeout(() => root.removeAttribute("data-turning"), SHED_MS + REGROW_MS);
      release(false, true);
    }
    readPalette();
  };
  let turned = 0;
  document.addEventListener(AMBIENCE_EVENT, turn);

  // 摇摆：滚动速度和风一起推，每根枝条一个弹簧；停稳后恢复原形状并停止逐帧计算
  let swinging = 0;
  let lastTime = 0;
  let lastScroll = window.scrollY;
  let wind = 0;
  let gust = 0; // 天气的风，正为向右
  let gustAt = 0;
  const shape = (angles: (stem: Stem, side: Side, index: number) => number, seconds: number) => {
    for (const side of sides) {
      const { stems, sprouts } = side;
      const before = stems.map(({ spring, limit }) => bentBy(spring.angle, limit));
      const now = stems.map((stem, i) => angles(stem, side, i));
      const poses = bend(stems, now);
      side.poses = poses;
      stems.forEach(({ node, wood, d, depth }, i) => {
        node.setAttribute("d", seconds ? smooth(poses[i].points) : d);
        if (season || !seconds) wood.setAttribute("d", bark(poses[i].points, depth));
      });
      for (const leaf of sprouts) {
        const { points, turns } = poses[leaf.branch];
        const [x, y] = points[leaf.step];
        const pace = seconds && leaf.kind !== "drift" ? (now[leaf.branch] - before[leaf.branch]) / seconds : 0;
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
    if (time - gustAt > BREATH_MS) gust = 0;
    const push = Math.tanh(wind / GALE);
    const springs = sides.flatMap(({ stems }) => stems.map(({ spring }) => spring));
    const calm = !gust && Math.abs(push) < 0.002 && springs.every(({ angle, velocity }) => Math.abs(angle) < 0.008 && Math.abs(velocity) < 0.04);
    if (reduced.matches || calm) {
      swinging = 0;
      wind = 0;
      gust = 0;
      for (const spring of springs) spring.angle = spring.velocity = 0;
      shape(() => 0, 0);
      root.removeAttribute("data-swaying");
      return;
    }
    // 横风：左侧枝条被吹得压低，右侧被掀起；各枝轻重不一地抖
    const force = ({ mirrored }: Side, i: number) => push + (gust ? (mirrored ? gust : -gust) * (1 + 0.35 * Math.sin(time / 210 + i * 1.7)) : 0);
    shape(({ spring, limit }, side, i) => bentBy(stepSpring(spring, force(side, i), seconds), limit), seconds);
    swinging = requestAnimationFrame(swing);
  };
  const startSwing = () => {
    if (swinging || reduced.matches || !sides.some(({ stems }) => stems.length)) return;
    lastTime = performance.now();
    lastScroll = window.scrollY;
    root.setAttribute("data-swaying", "");
    swinging = requestAnimationFrame(swing);
  };

  let frame = 0;
  window.addEventListener(
    "scroll",
    () => {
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
    clearTimeout(resizing);
    resizing = window.setTimeout(rebuild, 150);
  });

  const mirror = (x: number, { mirrored }: Side) => (mirrored ? viewport - x : x);

  // 鼠标经过：附近没长出的提前长出，长好的晃一下
  let pointer: { x: number; y: number } | null = null;
  let touching = 0;
  const sway = (leaf: Sprout, x: number, now: number) => {
    if (leaf.kind === "drift" || now < Math.max(leaf.readyAt, leaf.restAt)) return;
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
    for (const side of sides) {
      const x = mirror(pointer.x, side);
      side.sprouts.forEach((leaf, i) => {
        if (Math.abs(leaf.x - x) > TOUCH || Math.hypot(leaf.x - x, leaf.y - pointer!.y) > TOUCH) return;
        if (leaf.readyAt) sway(leaf, x, now);
        else if (now - begun > leaf.at * 1000 && !(season === "autumn" && side.bare.has(i))) sprout(leaf, Math.random() * 240);
      });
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

  // 落下的一份：放进当季的叶层，换季时一起退场
  const faller = (leaf: Sprout) => {
    const outer = draw("g", { "data-falling": "" }, leaf.node.parentElement!);
    const copy = leaf.node.cloneNode(true) as SVGGElement;
    copy.setAttribute("data-still", "");
    outer.appendChild(copy);
    return { outer, blade: copy.querySelector(".blade")! };
  };
  const detach = (leaf: Sprout) => {
    leaf.readyAt = Infinity;
    leaf.blade.getAnimations().forEach((animation) => animation.cancel());
    leaf.node.removeAttribute("data-out");
    leaf.node.removeAttribute("data-still");
  };
  const regrow = (leaf: Sprout, wait: number) =>
    window.setTimeout(() => {
      leaf.readyAt = 0;
      sprout(leaf, 0);
    }, wait);

  // 叶子与花瓣：左右飘摆、翻转着落到底部
  const flutter = (leaf: Sprout, delay: number, done?: () => void) => {
    const { outer, blade } = faller(leaf);
    if (leaf.kind === "blossom") {
      blade.replaceChildren();
      paint(PETAL_SHAPE, blade);
    } else detach(leaf);

    const depth = ground - leaf.y + leaf.size;
    const duration = 1400 + (FULL_FALL - 1400) * (depth / window.innerHeight);
    const drift = (Math.random() * 2 - 1) * 50;
    const reach = 14 + Math.random() * 18; // 左右飘摆的幅度
    const side = Math.random() < 0.5 ? 1 : -1;
    const swings = (duration / (1100 + Math.random() * 500)) * Math.PI * 2;
    const flips = (duration / (1200 + Math.random() * 2000)) * Math.PI * 2; // 每片翻得快慢不同
    const steps = Math.ceil(duration / 90);
    const path: Keyframe[] = [];
    const spin: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const loose = Math.min(1, p * 5); // 刚脱落时幅度从零开始
      const x = drift * p + side * Math.sin(swings * p) * reach * loose;
      path.push({ transform: `translate(${x.toFixed(1)}px, ${(depth * p ** 1.2).toFixed(1)}px)`, opacity: Math.min(1, (1 - p) * 6) });
      const angle = side * (Math.cos(swings * p) * 38 * loose + 90 * p);
      spin.push({ transform: `rotate(${angle.toFixed(1)}deg) scaleY(${(1 - loose * (0.5 - 0.5 * Math.cos(flips * p)) * 0.6).toFixed(2)})` });
    }
    const timing: KeyframeAnimationOptions = { duration, delay, fill: "both" };
    blade.animate(spin, timing);
    outer.animate(path, timing).onfinish = () => {
      outer.remove();
      done?.();
    };
  };

  // 积雪：直直掉下、散成几小团，枝条轻轻弹起
  const slump = (leaf: Sprout, stem: Stem, delay: number) => {
    const { outer, blade } = faller(leaf);
    detach(leaf);
    const crumbs = Array.from({ length: 5 }, () => {
      const r = 1 + Math.random() * 1.8;
      return draw("path", { d: `M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`, class: "wash" }, blade);
    });
    const depth = Math.min(ground - leaf.y, 260 + Math.random() * 120);
    const timing: KeyframeAnimationOptions = { duration: 620 + depth * 1.3, delay, fill: "both" };
    for (const crumb of crumbs) {
      const x = (Math.random() * 2 - 1) * 14;
      crumb.animate([{ transform: `translate(${x * 0.6}px, -3px)` }, { transform: `translate(${x * 1.8}px, ${(-30 - Math.random() * 60).toFixed(0)}px)` }], timing);
    }
    outer.animate(
      [
        { transform: "translateY(0)", opacity: 1, easing: "cubic-bezier(0.55, 0, 0.9, 0.55)" },
        { opacity: 0.9, offset: 0.6 },
        { transform: `translateY(${depth.toFixed(0)}px)`, opacity: 0 },
      ],
      timing,
    ).onfinish = () => {
      outer.remove();
      regrow(leaf, 12_000 + Math.random() * 8000);
    };
    window.setTimeout(() => {
      stem.spring.velocity += 1.6;
      startSwing();
    }, delay);
  };

  const shake = (x: number, y: number, radius: number) => {
    if (reduced.matches) return;
    const now = performance.now();
    for (const side of sides) {
      const from = mirror(x, side);
      for (const leaf of side.sprouts) if (leaf.readyAt && Math.hypot(leaf.x - from, leaf.y - y) <= radius) sway(leaf, from, now);
    }
  };
  // 点击一侧：附近的叶、花瓣、积雪落下，留下的晃一下。总开关关闭时落叶稍后在原处重新长出
  const drop = (clientX: number, y: number) => {
    if (reduced.matches) return;
    const right = clientX > viewport / 2;
    const now = performance.now();
    for (const side of sides) {
      if (side.mirrored !== right) continue;
      const ready = side.sprouts.filter(({ kind, readyAt }) => readyAt && readyAt <= now && (season !== "spring" || kind === "blossom"));
      const most = season === "summer" ? 6 : season === "winter" ? 2 : Infinity;
      nearestLeaves(ready, mirror(clientX, side), y)
        .slice(0, most)
        .forEach((leaf, i) => {
          const delay = i * 45 + Math.random() * 40;
          if (leaf.kind === "drift") slump(leaf, side.stems[leaf.branch], delay);
          else if (leaf.kind === "blossom") flutter(leaf, delay);
          else if (season === "autumn") {
            side.bare.add(side.sprouts.indexOf(leaf));
            flutter(leaf, delay);
          } else flutter(leaf, delay, () => regrow(leaf, 1000 + Math.random() * 2000));
        });
    }
    shake(clientX, y, SHAKE);
  };
  onBlankClick(drop, () => wide.matches && !reduced.matches);

  readPalette();
  rebuild();
  return {
    perches() {
      const elapsed = (performance.now() - begun) / 1000;
      return sides.flatMap(({ mirrored, perches, poses, stems }) =>
        perches
          .filter(({ at, branch }) => elapsed > at + 1 || stems[branch].node.hasAttribute("data-still"))
          .map(({ branch, step, angle }) => {
            const { points, depth } = stems[branch];
            const [x, y] = (poses[branch]?.points ?? points)[step];
            const slope = angle + (poses[branch]?.turns[step] ?? 0);
            const top = y - girth(depth, step / (points.length - 1)) / 2; // 站在枝条上沿
            return { x: mirrored ? viewport - x : x, y: top, angle: mirrored ? -slope : slope, side: mirrored ? ("right" as const) : ("left" as const) };
          }),
      );
    },
    blow(push) {
      if (!push && !gust) return;
      gust = Math.max(-1, Math.min(1, push));
      gustAt = performance.now();
      if (gust) startSwing();
    },
    shake,
    drop,
  };
}
