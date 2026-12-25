// 居民（season-scenes.md"居民"）：选谁、站哪、什么时候动。平时静止，动作由定时器触发、交给 WAAPI 播放；
// frame 里只跟随枝条和底部、判断暖光远近。造型见 SceneResidents.astro
import type { SceneActor, Stage } from "./types";
import { areaOf, awayFor, fits, freeSpans, groundSpot, idleGap, LIGHT_GONE_MS, LIGHT_NEAR, type Reaction, roamGap, type Role, roleFor, route, type Spot } from "./residents/cast";
import { fading, FLICK, flight, hops, IDLES, landing, type Move, rise, sink } from "./residents/moves";

const FADE_MS = 500; // 与 SceneResidents.astro 的淡入淡出一致
const GROW_MS = 3400; // 打开页面时等主要的枝条长好再出场
const GROW_WAIT_MS = 400;
const GROW_TRIES = 8; // 还没有能站的枝条就再等等，之后改站底部
const WIDE = 1280;
const AWAKE_MS = 2600;
const PACE = 38; // 散步，px/s
const FOLLOW = 40; // 枝条晃动时，原来的位置最多移动这么远
const PRINT_GAP_MS = 300;
const PRINT_MS = 9000;

export function createResidents(root: HTMLElement): SceneActor {
  const layer = root.querySelector<SVGSVGElement>("[data-scene-residents]")!;
  const figure = (name: string) => layer.querySelector<SVGGElement>(`[data-resident="${name}"]`)!;

  let stage: Stage;
  let role: Role;
  let spot: Spot | null = null; // null 为没有放得下的位置
  let state: "none" | "here" | "away" = "none";
  let side: "left" | "right" = "right"; // 出场总在右侧，受惊回来后换着站
  let still = false; // 减弱动效
  let checked: Stage["avoid"] | null = null;
  let walk: { from: number; to: number; started: number; ms: number } | null = null;
  const timers = { coming: 0, idling: 0, roaming: 0 };
  let playing: Animation[] = [];

  const cancel = (name: keyof typeof timers) => {
    clearTimeout(timers[name]);
    timers[name] = 0;
  };
  const later = (name: keyof typeof timers, ms: number, run: () => void) => {
    clearTimeout(timers[name]);
    timers[name] = window.setTimeout(() => {
      timers[name] = 0;
      if (root.hasAttribute("data-on")) run();
    }, ms);
  };
  const halt = () => {
    for (const name of ["coming", "idling", "roaming"] as const) cancel(name);
    for (const animation of playing) animation.cancel();
    playing = [];
    walk = null;
    for (const node of layer.querySelectorAll("[data-in]")) for (const name of ["data-awake", "data-walking", "data-shut"]) node.removeAttribute(name);
  };
  const play = (node: Element, frames: Keyframe[], options: KeyframeAnimationOptions, done?: () => void) => {
    const animation = node.animate(frames, { easing: "ease-in-out", ...options });
    playing.push(animation);
    animation.onfinish = () => {
      playing = playing.filter((other) => other !== animation);
      done?.();
      if (options.fill) animation.cancel();
    };
  };
  const perform = ({ part, frames, ms }: Move) => {
    for (const node of figure(role.figure).querySelectorAll(part)) play(node, frames, { duration: ms });
  };

  const place = (node: SVGGElement, { x, y, angle, facing, on }: Spot) => {
    node.setAttribute("transform", `translate(${x.toFixed(1)} ${(on === "perch" ? y + 1 : y).toFixed(1)}) rotate(${(angle * role.lean).toFixed(1)}) scale(${facing} 1)`);
    node.dataset.stand = on;
  };
  // 同时只有一个造型在场；instant 时不淡入淡出
  const show = (name: string | null, instant = false) => {
    layer.toggleAttribute("data-instant", instant);
    for (const node of layer.querySelectorAll<SVGGElement>("[data-in]")) if (node.dataset.resident !== name) delete node.dataset.in;
    if (!name || !spot) return;
    const node = figure(name);
    place(node, spot);
    if (role.pose) node.dataset.pose = role.pose;
    node.dataset.in = "";
  };

  const branchless = () => !stage.branches || stage.width < WIDE;
  // 出场时站右侧最高的枝条，回来时随便挑一处；patient 为树枝还在长，先等等
  const find = (first: boolean, patient = false): Spot | null => {
    checked = stage.avoid;
    if (role.home === "perch" && !branchless()) {
      const free = stage
        .branches!.perches()
        .map(({ x, y, angle, side }): Spot => ({ x, y, angle, facing: side === "left" ? 1 : -1, on: "perch" }))
        .filter((candidate) => fits(candidate, role.box, stage));
      // 小影子避开暖光停着的地方
      const { light } = stage;
      const lit = ({ x, y }: Spot) => Number(role.figure === "shadow" && light.strength > 0 && Math.hypot(light.x - x, light.y - y + role.box.up / 2) < LIGHT_NEAR + 15);
      if (first) free.sort((a, b) => lit(a) - lit(b) || a.facing - b.facing || a.y - b.y);
      if (free.length || patient) return free[first ? 0 : Math.floor(Math.random() * free.length)] ?? null;
    }
    // 站在地上时，垂到脚下的部分不算
    return groundSpot({ ...role.box, down: 0 }, stage, side, role.at);
  };

  const settle = () => {
    state = "here";
    if (still) return;
    idle();
    if (role.pose === "umbrella" || role.pose === "firefly") later("roaming", role.pose === "firefly" ? idleGap() : roamGap() / 2, roam);
    if (role.figure === "prints") leavePrints();
  };
  const idle = () => {
    if (!role.idles.length) return;
    later("idling", idleGap(), () => {
      if (!walk && !figure(role.figure).hasAttribute("data-awake")) perform(IDLES[role.idles[Math.floor(Math.random() * role.idles.length)]]);
      idle();
    });
  };
  const enter = (instant: boolean, tries = 0) => {
    spot = find(true, tries < GROW_TRIES && !still);
    if (!spot) {
      state = "none";
      if (role.home === "perch" && !branchless() && tries < GROW_TRIES) later("coming", GROW_WAIT_MS, () => enter(instant, tries + 1));
      return;
    }
    show(role.figure, instant);
    settle();
  };
  const move = () => {
    side = "right";
    halt();
    show(null);
    state = "none";
    later("coming", FADE_MS, () => enter(false));
  };

  // 到屏幕边的距离：受惊时都往外侧跑
  const toEdge = () => Math.min(spot!.x, stage.width - spot!.x) + 60;
  const outward = () => (spot!.x < stage.width / 2 ? -1 : 1);
  const LEAVE: Record<Exclude<Reaction, "look" | "flick">, () => void> = {
    fly() {
      spot!.facing = outward();
      show("sparrow-fly", true);
      play(figure("sparrow-fly").querySelector(".act")!, flight(toEdge(), Math.min(260, spot!.y * 0.6)), { duration: 1500, easing: "ease-in", fill: "forwards" }, () => show(null, true));
    },
    dash() {
      spot!.facing = outward();
      show("squirrel-run", true);
      play(figure("squirrel-run").querySelector(".act")!, fading(hops(Math.min(130, toEdge()), 3, 9), 1, 0), { duration: 620, easing: "linear", fill: "forwards" }, () => show(null, true));
    },
    hop() {
      spot!.facing = outward();
      show(role.figure);
      const distance = toEdge();
      play(figure(role.figure).querySelector(".act")!, hops(distance, Math.max(2, Math.round(distance / 75)), 26), { duration: Math.max(2, Math.round(distance / 75)) * 340, easing: "linear", fill: "forwards" }, () => show(null, true));
    },
    duck() {
      play(figure(role.figure).querySelector(".act")!, sink(role.box.up + 8), { duration: 420, fill: "forwards" }, () => show(null, true));
    },
    shut() {
      figure(role.figure).setAttribute("data-shut", ""); // 花丛还在，只是眼睛不见了
    },
  };
  const RETURN: typeof LEAVE = {
    fly() {
      const lift = Math.min(220, spot!.y * 0.5);
      show("sparrow-fly", true);
      play(figure("sparrow-fly").querySelector(".act")!, landing(toEdge(), lift), { duration: 1700, easing: "ease-out", fill: "forwards" }, () => {
        show(role.figure, true);
        perform(IDLES.hop);
      });
    },
    dash() {
      show("squirrel-run", true);
      play(figure("squirrel-run").querySelector(".act")!, fading(hops(70, 2, 6).map(({ transform }) => ({ transform: `translateX(-70px) ${transform as string}` })), 0, 1), { duration: 700, easing: "linear", fill: "forwards" }, () => show(role.figure, true));
    },
    hop() {
      const distance = toEdge();
      const count = Math.max(2, Math.round(distance / 60));
      show(role.figure, true);
      play(figure(role.figure).querySelector(".act")!, hops(distance, count, 16).map(({ transform }) => ({ transform: `translateX(${-distance}px) ${transform as string}` })), { duration: count * 480, easing: "linear" });
    },
    duck() {
      show(role.figure, true);
      play(figure(role.figure).querySelector(".act")!, rise(role.box.up + 8), { duration: 1500 });
    },
    shut() {
      figure(role.figure).removeAttribute("data-shut");
    },
  };

  const leave = (kind: Exclude<Reaction, "look" | "flick">) => {
    // 走到一半时从当前位置躲开
    if (walk) spot!.x = position();
    halt();
    place(figure(role.figure), spot!);
    state = "away";
    LEAVE[kind]();
  };
  const comeBack = () => {
    side = Math.random() < 0.5 ? "left" : "right";
    if (role.reaction !== "shut") spot = find(false);
    if (!spot) {
      state = "none";
      return;
    }
    for (const animation of playing) animation.cancel();
    playing = [];
    RETURN[role.reaction as keyof typeof RETURN]();
    settle();
  };

  // 散步（撑伞的走到另一侧，跟着萤火虫的在附近来回）
  const position = () => (walk ? walk.from + (walk.to - walk.from) * Math.min(1, (performance.now() - walk.started) / walk.ms) : spot!.x);
  const roam = () => {
    const near = role.pose === "firefly";
    const spans = freeSpans(role.box, stage);
    const { x } = spot!;
    const forward = spot!.facing * (Math.random() < 0.7 ? 1 : -1);
    const home = spans.find(([from, to]) => x >= from && x <= to);
    if (!home) return;
    let goal = stage.width - x;
    if (near) {
      const reach = 50 + Math.random() * 70;
      goal = Math.min(home[1], Math.max(home[0], x + forward * reach));
      if (Math.abs(goal - x) < 30) goal = Math.min(home[1], Math.max(home[0], x - forward * reach));
    } else side = goal < stage.width / 2 ? "left" : "right";
    stroll(route(spans, x, goal), () => {
      if (!near) spot!.facing = side === "left" ? 1 : -1; // 走到了，转过来朝着中间
      place(figure(role.figure), spot!);
      later("roaming", near ? idleGap() : roamGap(), roam);
    });
  };
  const stroll = ([leg, ...rest]: [number, number][], done: () => void, resumed = false) => {
    const node = figure(role.figure);
    if (!leg) {
      node.removeAttribute("data-walking");
      done();
      return;
    }
    const [from, to] = leg;
    const distance = Math.abs(to - from);
    const ms = (distance / PACE) * 1000;
    Object.assign(spot!, { x: from, facing: to > from ? 1 : -1 });
    place(node, spot!);
    node.setAttribute("data-walking", "");
    walk = { from, to, started: performance.now(), ms };
    const edge = Math.min(0.4, 40 / distance); // 在文字前后淡出淡入
    const frames: Keyframe[] = [
      { translate: "0 0", opacity: resumed ? 0 : 1, offset: 0 },
      { opacity: 1, offset: edge },
      { opacity: 1, offset: 1 - edge },
      { translate: `${distance.toFixed(1)}px 0`, opacity: rest.length ? 0 : 1, offset: 1 },
    ];
    if (role.pose === "firefly") play(node.querySelector(".firefly")!, [{ translate: "0 0" }, { translate: "20px -8px", offset: 0.25 }, { translate: "14px 3px", offset: 0.7 }, { translate: "0 0" }], { duration: ms + 600 });
    play(node.querySelector(".act")!, frames, { duration: ms, easing: "linear", fill: "forwards" }, () => {
      walk = null;
      spot!.x = to;
      place(node, spot!);
      stroll(rest, done, true);
    });
  };

  // 一串小脚印：一步一步多出来，过一会儿依次消失，再换个地方
  const leavePrints = () => {
    const prints = figure("prints").querySelectorAll(".print");
    prints.forEach((print, i) =>
      play(print, [{ opacity: 0 }, { opacity: 1, offset: 0.03 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }], { duration: PRINT_MS, delay: i * PRINT_GAP_MS, easing: "linear" }),
    );
    later("roaming", PRINT_MS + prints.length * PRINT_GAP_MS + idleGap() / 2, () => {
      side = side === "left" ? "right" : "left";
      spot = find(false);
      if (!spot) return;
      place(figure("prints"), spot);
      leavePrints();
    });
  };

  const follow = () => {
    if (spot!.on === "ground") {
      if (spot!.y === stage.ground) return;
      spot!.y = stage.ground;
    } else {
      const { x, y } = spot!;
      const perch = branchless() ? null : stage.branches!.perches().find((next) => Math.hypot(next.x - x, next.y - y) < FOLLOW);
      if (!perch) {
        move();
        return;
      }
      if (Math.abs(perch.x - x) + Math.abs(perch.y - y) < 0.2) return;
      Object.assign(spot!, { x: perch.x, y: perch.y, angle: perch.angle });
    }
    place(figure(role.figure), spot!);
  };
  const watchLight = () => {
    const { light } = stage;
    if (!light.strength || role.figure !== "shadow" || state === "none" || !spot) return;
    const area = areaOf({ ...spot, x: position() }, role.box);
    const near = Math.hypot(light.x - position(), light.y - (area.top + area.bottom) / 2) < LIGHT_NEAR;
    if (near && state === "here") leave(role.reaction as "duck" | "shut");
    else if (near) cancel("coming");
    else if (state === "away" && !timers.coming) later("coming", LIGHT_GONE_MS, comeBack);
  };

  return {
    change(next, from) {
      stage = next;
      still = next.reduced;
      halt();
      side = "right";
      role = roleFor(next.look);
      root.toggleAttribute("data-still", still);
      const instant = still || from?.scheme === undefined || from.scheme !== next.look.scheme;
      state = "none";
      show(null, instant);
      if (still || (from && instant)) enter(true);
      else later("coming", from ? FADE_MS : role.home === "perch" && !branchless() ? GROW_MS : 0, () => enter(false));
    },
    frame(next) {
      stage = next;
      if (still !== next.reduced) {
        this.change(next, null);
        return;
      }
      if (role.pose === "glimpse") layer.style.setProperty("--glimpse", still ? "0.8" : Math.min(1, next.flash * 4).toFixed(2));
      if (state === "here" || (state === "away" && role.reaction === "shut")) follow();
      if (checked !== next.avoid) {
        checked = next.avoid;
        const size = spot?.on === "ground" ? { ...role.box, down: 0 } : role.box;
        if (state === "here" && !fits({ ...spot!, x: position() }, size, next)) {
          if (still) enter(true);
          else move();
          if (still && !spot) show(null, true);
        } else if (state === "none" && !timers.coming) enter(false, GROW_TRIES);
      }
      if (!still) watchLight();
    },
    tap() {
      if (state !== "here" || !role.reaction || role.figure === "shadow") return;
      const node = figure(role.figure);
      if (role.reaction === "flick") perform(FLICK);
      else if (role.reaction === "look") {
        node.setAttribute("data-awake", "");
        later("roaming", AWAKE_MS, () => node.removeAttribute("data-awake"));
      } else {
        leave(role.reaction);
        later("coming", awayFor(), comeBack);
      }
    },
  };
}
