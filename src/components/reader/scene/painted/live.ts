// 插画版会动的部分，按需加载：两侧枝叶、居民和落叶画在一块画布上（season-scenes.md"插画版"）。
// 这里管组合、坐标换算和点击；各季有什么、怎么动由清单（Cast）给出：spring.ts、summer.ts、autumn.ts、winter.ts。
// 同一季的几种天气、昼夜共用枝叶（Scene），切换时枝条和正在飘的花瓣都不动，只换色调、天气和居民
import { createFoliage, type Foliage, type FoliageData, type Habit } from "./foliage";
import type { Point } from "./kitten-rig";
import type { Look } from "../types";
import type { Roof } from "./beads";
import { createPainter, loadImage, type FoliageView, type Painter, type Place } from "./painter";
import type { Tone } from "./tone";
import type { Around, Puddles, Wet } from "./wet";

const DOZE = 1 / 31; // 没人碰时约 30 帧每秒
const MAX_PIXELS = 3.2e6;
const PAGE = { width: 1440, height: 819 };
const SIDE = 400; // 宽屏每侧的宽度（稿像素）
const NAMES = ["left", "right", "branch"] as const; // 绘制顺序：左、右下、居民那根
const TEXT_SOFT = 44; // 离文字多近开始淡
const TEXT_ALPHA = 0.07;
const SWAP = 0.5; // 换居民时淡入淡出的秒数
const LAMP_RADIUS = 230;
const TALL = 500 / 819; // 视口比这更窄长时远景换竖着的那张，同 painted.css
const NAV = 92; // 夜里顶栏文字背后的花压暗到这个高度
export type PartName = (typeof NAMES)[number];
type Pointer = { x: number; y: number; touch: boolean } | null;
type Rect = { left: number; top: number; right: number; bottom: number };

export interface Resident {
  readonly calm: boolean; // 没什么动作，可以画得慢些
  readonly mood: string;
  // 都是右侧的稿坐标：ceiling、floor 为画布上下沿；lamp 为暖光，亮色时为 null；wide 为宽屏
  step(seconds: number, around: { pointer: Point | null; touch?: boolean; ceiling: number; floor: number; lamp: Point | null; wide: boolean }): void;
  tap(point: Point): void;
  draw(place: Place, alpha: number): void; // alpha 为换组合时淡到多少，painter.fade 已经设好
  readonly roof?: Roof | null; // 下雨时替居民挡雨的东西，右侧稿坐标
  readonly sky?: Sky; // 有它的组合要写 full
  readonly behind?: boolean; // 在枝叶后面（站在远处的地上）
  readonly glow?: { at: Point; strength: number } | null; // 它带来的灯（船灯），右侧稿坐标；色调要写 beacon
}
// 居民自带的天气（萤火虫、夏天的雨）：和居民一起来、一起淡走。坐标为画布上的 CSS 像素
export interface Sky {
  step(seconds: number, around: Around, places: Places): void; // 在居民之前
  front(around: Around, alpha: number): void; // 在最前面
  tap?(x: number, y: number): void;
  loose?(x: number, y: number, scale: number): void; // 枝上有东西松脱
  land?(x: number, y: number, scale: number): void; // 它落到地上；有它时地面接住落下的东西
}
export type Places = Record<"left" | "right", Place>; // 两侧稿原点的位置与缩放
// 一套枝叶：图集与骨架
export interface Wear {
  images: Record<PartName, string>; // 可以是同一张
  small?: string; // 只有居民那根枝条时用的小图
  data: Record<PartName, FoliageData>;
  phone?: FoliageData; // 窄屏的那根枝条换一副骨架，贴图是 small
}
interface Narrow {
  left: number;
  top: number;
  width: number;
  above?: number;
}
// 一种组合：同一季里各不相同的部分
export interface Scene {
  wear?: Wear; // 自带枝叶，不用全季共用的那套；切换时两套交叠着换
  tone?: Tone;
  habit?: Partial<Habit>;
  shed?: [hit: number, miss: number]; // 点中、没点中时落几片
  drizzle?: [number, number]; // 每隔几秒自己落一片
  puddles?: Puddles; // 下雨
  full?: boolean; // 居民自带天气，画布盖满整屏
  shake?: number; // 点一下，两侧枝叶跟着晃多大
  narrow?: Narrow; // 窄屏取稿中的另一块，不用全季共用的那块
  moon?: Record<"wide" | "tall", number[]>; // 远景里的月亮：x, y, 比设计稿大多少；tall 为竖着的那张远景。色调要写 moon
  resident(painter: Painter, on: { branch: Foliage; view: FoliageView }): Promise<Resident>;
}
export interface Cast extends Wear {
  habit: Habit;
  narrow: Narrow; // 窄屏只画居民那根枝条：它在稿中的位置；above 为上方多留的画布（CSS 像素）
  avoidText?: boolean; // 飘到文字附近时变淡
  scene(look: Look): Scene; // 同一种组合每次返回同一个对象
  wet?(painter: Painter, image: HTMLImageElement): Wet; // 有雨的季节
  afloat?: string; // 浮在水上的另有一张图，不用枝叶的图集
  beads?: Record<PartName, number[][]>; // 下雨时全季共用的那套枝叶在哪挂水珠：稿 x, y | 长在哪（Foliage.ride）
}
interface Part {
  name: PartName;
  data: FoliageData;
  foliage: Foliage;
  view: FoliageView;
}
// 视口坐标
export interface Surroundings {
  pointer: Pointer;
  avoid: Rect[];
  light: { x: number; y: number; strength: number };
  origin: { left: number; top: number }; // 插画容器的左上角
}
export interface Live {
  readonly full: boolean; // 整屏都有东西，枝条滚出视口也要接着画
  layout(): void; // 尺寸变了
  change(look: Look, instant: boolean): void; // instant：换昼夜，马上就要画好
  frame(seconds: number, around: Surroundings): void; // seconds 为 0 时只重画
  tap(x: number, y: number): void; // 视口坐标
  destroy(): void;
}

export async function createLive(root: HTMLElement, cast: Cast, look: Look, onLost: () => void): Promise<Live | null> {
  const find = (name: string) => root.querySelector<HTMLElement>(`[data-painted-${name}]`)!;
  const leftBox = find("left");
  const rightBox = find("right");
  const moodBox = root.querySelector<HTMLElement>("[data-painted-resident]")!;
  const canvas = document.createElement("canvas");
  root.appendChild(canvas);
  const painter: Painter | null = createPainter(canvas, onLost);
  if (!painter) {
    canvas.remove();
    return null;
  }

  const habit = { ...cast.habit };
  let scene = cast.scene(look);
  Object.assign(habit, scene.habit);
  let heading = scene; // 要换到哪；它的枝叶没到之前先留着原来的
  const wearOf = (one: Scene): Wear => one.wear ?? cast;
  const narrowOf = (one: Scene) => one.narrow ?? cast.narrow;
  const outfits = new Map<Wear | FoliageData, { parts: Part[]; asked: Set<PartName> }>();
  const outfitOf = (wear: Wear) => {
    const key = (!leftBox.offsetWidth && wear.phone) || wear; // 窄屏另有骨架的，宽窄各算一套
    if (!outfits.has(key)) outfits.set(key, { parts: [], asked: new Set() });
    return outfits.get(key)!;
  };
  let { parts } = outfitOf(wearOf(scene));
  let leaving: { parts: Part[]; tone: Tone | null; passed: number; at: Place | null } | null = null; // 正在换下的那套；at 见 stay
  const wanted = (): PartName[] => (leftBox.offsetWidth ? [...NAMES] : ["branch"]);
  const images = new Map<string, Promise<HTMLImageElement>>();
  const imageOf = (url: string) => {
    if (!images.has(url)) {
      const loading = loadImage(url);
      images.set(url, loading);
      loading.catch(() => images.delete(url)); // 断网时没下到的，下次换过来再试
    }
    return images.get(url)!;
  };
  const loadParts = (wear = wearOf(scene)) => {
    const { parts, asked } = outfitOf(wear);
    return Promise.all(
      wanted()
        .filter((name) => !asked.has(name))
        .map(async (name) => {
          asked.add(name);
          const data = (!leftBox.offsetWidth && wear.phone) || wear.data[name];
          const foliage = createFoliage(data, Math.random, habit);
          const image = await imageOf(leftBox.offsetWidth ? wear.images[name] : (wear.small ?? wear.images[name])).catch((error) => {
            asked.delete(name);
            throw error;
          });
          if (gone) return;
          parts.push({ name, data, foliage, view: painter.addFoliage(image, foliage) });
          parts.sort((a, b) => NAMES.indexOf(a.name) - NAMES.indexOf(b.name));
        }),
    );
  };
  let gone = false;
  await loadParts();
  // 居民：每种组合一位，来过的留着，下次直接用
  const cached = new Map<Scene, Resident>();
  let now: { resident: Resident; alpha: number } | null = null;
  let old: { resident: Resident; alpha: number; at: Place | null } | null = null;
  const invite = async (alpha: number) => {
    const wanted = scene;
    const { foliage: branch, view } = parts.find(({ name }) => name === "branch")!;
    const resident = cached.get(wanted) ?? (await wanted.resident(painter, { branch, view }));
    if (gone) return;
    cached.set(wanted, resident);
    if (wanted !== scene) return;
    now = { resident, alpha };
    ground();
  };
  let wet: Wet | null = null;
  // 落下的东西由谁接住：水面，或居民自带的天气（雪地）
  const ground = () => {
    const pond = scene.puddles && wet;
    const sky = now?.resident.sky;
    for (const { name, foliage } of parts) {
      const to = (put: ((x: number, y: number, scale: number) => void) | undefined) => put && ((x: number, y: number) => { const { x: left, y: top, scale } = places[sideOf(name)]; put(left + x * scale, top + y * scale, scale); });
      foliage.land = (pond ? to((x, y) => pond.land(x, y)) : to(sky?.land)) ?? null;
      foliage.loose = to(sky?.loose) ?? null;
    }
  };
  const weather = async (instant: boolean) => {
    if (!wet && cast.wet && scene.puddles) wet = cast.wet(painter, await imageOf(cast.afloat ?? (leftBox.offsetWidth ? cast.images.branch : (cast.small ?? cast.images.branch))));
    if (gone) return;
    wet?.rain(scene.puddles ?? null, instant);
    ground();
  };

  // 每一侧：稿坐标原点在画布里的位置（CSS 像素）与缩放
  const places: Places = { left: { x: 0, y: 0, scale: 1 }, right: { x: 0, y: 0, scale: 1 } };
  const sideOf = (name: PartName) => (name === "left" ? "left" : "right");
  await invite(1);
  let ratio = 1;
  let width = 0;
  let height = 0;
  let canvasTop = 0; // 画布在容器里从哪开始
  let box = root.getBoundingClientRect() as { left: number; top: number }; // 画布在视口里的左上角
  let stale = true;
  let waited = 0;
  let last: Pointer = null;
  let drizzleIn = 1.5;

  const layout = () => {
    // 量布局尺寸，不受动画影响。画布只盖住用得到的高度
    const wide = leftBox.offsetWidth > 0;
    const narrow = narrowOf(scene);
    const scale = rightBox.offsetWidth / (wide ? SIDE : narrow.width);
    const top = wide || scene.puddles || scene.full ? 0 : Math.max(0, rightBox.offsetTop - (narrow.above ?? 30));
    width = root.offsetWidth;
    height = root.offsetHeight - top;
    canvas.style.top = `${top}px`;
    box = { left: box.left, top: box.top - canvasTop + top };
    canvasTop = top;
    canvas.style.height = `${height}px`;
    places.left = { x: 0, y: root.offsetHeight - PAGE.height * scale, scale };
    places.right = { x: width - PAGE.width * scale, y: wide ? places.left.y : rightBox.offsetTop - top - narrow.top * scale, scale };
    ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (width * height)));
    stale = true;
    waited = 1; // 立刻重画，不等下一拍
    const redress = async () => {
      await loadParts();
      const worn = outfitOf(wearOf(scene)).parts;
      if (gone || worn === parts || !worn.length) return;
      parts = worn; // 窗口在宽窄之间变了，换成对应的那副骨架；居民跟着新的枝条
      cached.delete(scene);
      await invite(1);
    };
    void redress().then(() => weather(false)).then(() => (waited = 1), () => {});
  };
  // 换下来的留在原处淡走：窄屏两种组合取的不是同一块，places 已经变了。y 按容器记，画布会挪
  const stay = (to: Scene): Place | null => (narrowOf(to) === narrowOf(scene) ? null : { ...places.right, y: places.right.y + canvasTop });
  const stayed = (at: Place | null, place: Place): Place => (at ? { ...at, y: at.y - canvasTop } : place);
  const onCanvas = ({ x, y, scale }: Place): Place => ({ x: x * ratio, y: y * ratio, scale: scale * ratio });
  // 视口坐标 → 某一侧的稿坐标
  const toPage = (x: number, y: number, side: "left" | "right"): Point => {
    const place = places[side];
    return [(x - box.left - place.x) / place.scale, (y - box.top - place.y) / place.scale];
  };
  const quiet = (avoid: Rect[]) => {
    const { left, top } = box;
    for (const { name, foliage } of parts) {
      const { x, y, scale } = places[sideOf(name)];
      foliage.hush = (px, py) => {
        const vx = left + x + px * scale;
        const vy = top + y + py * scale;
        const away = Math.min(...avoid.map((r) => Math.hypot(Math.max(r.left - vx, 0, vx - r.right), Math.max(r.top - vy, 0, vy - r.bottom))));
        return Math.min(1, TEXT_ALPHA + (1 - TEXT_ALPHA) * (away / TEXT_SOFT));
      };
    }
  };

  const surround = ({ light, avoid }: Surroundings): Around => {
    const { left, top } = box;
    const glow = now?.resident.glow;
    const beacon = glow ? { x: places.right.x + glow.at[0] * places.right.scale, y: places.right.y + glow.at[1] * places.right.scale, strength: glow.strength * now!.alpha } : null;
    return { width, height, ratio, beacon, lamp: { x: light.x - left, y: light.y - top, strength: light.strength }, text: avoid.map((r) => ({ left: r.left - left, right: r.right - left, top: r.top - top, bottom: r.bottom - top })) };
  };
  // 枝上的水珠和居民的伞，换成画布坐标
  const soaked = () => {
    const on = (side: "left" | "right", [x, y]: Point): Point => [places[side].x + x * places[side].scale, places[side].y + y * places[side].scale];
    const hang = parts.flatMap(({ name, foliage }) =>
      ((!scene.wear && cast.beads?.[name]) || []).map(([x, y, at]) => {
        const spot = foliage.ride(at, [x, y]);
        return spot && on(sideOf(name), spot);
      }),
    );
    const roof = now?.resident.roof;
    return { width, height, hang, roof: roof ? { tip: on("right", roof.tip), edge: roof.edge.map((point) => on("right", point)), ground: on("right", [0, roof.ground])[1] } : null };
  };
  // 月亮跟着远景走（PaintedAutumn.astro）：宽屏以上边中央为准铺满视口，窄屏以底边中央为准铺满整页
  const moonAt = () => {
    if (!scene.moon) return null;
    const [x, y, size] = scene.moon[window.innerWidth / window.innerHeight <= TALL ? "tall" : "wide"];
    const wide = leftBox.offsetWidth > 0;
    const zoom = Math.max(width / PAGE.width, (wide ? window.innerHeight : root.offsetHeight) / PAGE.height);
    return [width / 2 + (x - PAGE.width / 2) * zoom, wide ? y * zoom - box.top : height - (PAGE.height - y) * zoom, zoom * size].map((v) => v * ratio);
  };
  const paint = (scenery: Surroundings) => {
    if (stale) painter.resize(Math.round(width * ratio), Math.round(height * ratio));
    stale = false;
    painter.clear();
    const guests = [old, now].filter((one) => one !== null);
    const around = surround(scenery);
    const { lamp, beacon } = around;
    const moon = moonAt();
    const wetAround = wet?.busy ? around : null;
    const dress = (tone: Tone | null) => {
      painter.tone(tone);
      if (tone) painter.light({ x: lamp.x * ratio, y: lamp.y * ratio, radius: LAMP_RADIUS * ratio, strength: lamp.strength }, leftBox.offsetWidth ? NAV * ratio : 0, { beacon: beacon && { x: beacon.x * ratio, y: beacon.y * ratio, radius: LAMP_RADIUS * ratio, strength: beacon.strength }, moon });
    };
    const receive = (behind: boolean) => {
      for (const guest of guests) {
        const { resident, alpha } = guest;
        const place = onCanvas(stayed(guest === old ? old.at : null, places.right));
        if (Boolean(resident.behind) !== behind) continue;
        painter.fade(alpha);
        resident.draw(place, alpha);
      }
      painter.fade(1);
    };
    receive(true);
    // 新的一套先盖上来，旧的再淡走，中间不会变薄
    if (leaving) {
      dress(leaving.tone);
      painter.fade(Math.min(1, 2 - (2 * leaving.passed) / SWAP));
      for (const { name, view } of leaving.parts) view.draw(onCanvas(stayed(leaving.at, places[sideOf(name)])));
      painter.fade(1);
    }
    dress(scene.tone ?? null);
    const worn = leaving ? Math.min(1, (2 * leaving.passed) / SWAP) : 1;
    if (wetAround) wet!.back(wetAround);
    for (const { name, view, foliage } of parts) {
      const spot = places[sideOf(name)];
      const place = onCanvas(spot);
      foliage.glow = scene.tone?.kind === "night" ? { x: (lamp.x - spot.x) / spot.scale, y: (lamp.y - spot.y) / spot.scale, radius: LAMP_RADIUS / spot.scale, strength: lamp.strength } : null;
      painter.fade(worn);
      view.draw(place);
      painter.fade(1);
      if (name === "branch") receive(false);
    }
    if (wetAround) wet!.front(wetAround);
    for (const { resident, alpha } of guests) resident.sky?.front(around, alpha);
  };
  const falling = () => parts.reduce((sum, { foliage }) => sum + foliage.falling, 0);

  const enter = (to: Scene, instant: boolean) => {
    const whole = () => Boolean(scene.puddles || scene.full);
    const before = whole();
    const at = stay(to);
    const worn = outfitOf(wearOf(to)).parts;
    if (worn !== parts) leaving = instant ? null : { parts, tone: scene.tone ?? null, passed: 0, at: leftBox.offsetWidth ? null : at };
    parts = worn;
    scene = to;
    Object.assign(habit, cast.habit, scene.habit);
    old = instant || !now ? null : { ...now, at };
    now = null;
    void invite(instant ? 1 : 0);
    void weather(instant);
    if (before !== whole() || at) layout(); // 窄屏下雨要盖满整屏
    waited = 1;
  };

  layout();
  await weather(true);
  root.setAttribute("data-live", "");
  return {
    get full() {
      return Boolean(scene.full || scene.puddles || wet?.busy); // 雨停的那一两秒也要画完，不然雨丝停在半空
    },
    layout,
    change(next, instant) {
      const to = (heading = cast.scene(next));
      if (to === scene) return;
      const wear = wearOf(to);
      const { parts: worn } = outfitOf(wear);
      const has = (name: PartName) => worn.some((part) => part.name === name);
      if (wear === wearOf(scene) || wanted().every(has)) return enter(to, instant);
      void loadParts(wear).then(() => !gone && heading === to && to !== scene && has("branch") && enter(to, false), () => {});
    },
    frame(seconds, around) {
      const { pointer, avoid, light, origin } = around;
      box = { left: origin.left, top: origin.top + canvasTop };
      if (!places.right.scale) {
        if (!root.offsetWidth) return;
        layout(); // 加载完时这一季正藏着，量到的是 0
      }
      if (!seconds) return paint(around);
      waited += seconds;
      const quietNow = (!now || (now.resident.calm && now.alpha === 1)) && !old && !leaving && !wet?.busy;
      if (quietNow && !falling() && !pointer && waited < DOZE) return;
      const passed = Math.min(waited, 0.25);
      waited = 0;
      if (pointer && last && passed) {
        const vx = (pointer.x - last.x) / passed;
        const vy = (pointer.y - last.y) / passed;
        if (Math.hypot(vx, vy) > 40)
          for (const { name, foliage } of parts) {
            const { scale } = places[sideOf(name)];
            foliage.brush(...toPage(pointer.x, pointer.y, sideOf(name)), vx / scale, vy / scale);
          }
      }
      last = pointer && { ...pointer };
      const { drizzle } = scene;
      if (drizzle && (drizzleIn -= passed) < 0) {
        drizzleIn = drizzle[0] + Math.random() * (drizzle[1] - drizzle[0]);
        const { foliage, data: { tops } } = parts[Math.floor(Math.random() * parts.length)];
        const [x, y] = tops[Math.floor(Math.random() * tops.length)].root;
        foliage.shed(x, y, 1);
      }
      if (cast.avoidText && avoid.length && falling()) quiet(avoid);
      for (const { name, foliage } of parts) foliage.step(passed, (height - places[sideOf(name)].y) / places[sideOf(name)].scale);
      if (leaving) {
        for (const { name, foliage } of leaving.parts) foliage.step(passed, (height - places[sideOf(name)].y) / places[sideOf(name)].scale);
        if ((leaving.passed += passed) >= SWAP) leaving = null;
      }
      if (now) now.alpha = Math.min(1, now.alpha + passed / SWAP);
      if (old && (old.alpha -= passed / SWAP) <= 0) old = null;
      const near = { pointer: pointer && toPage(pointer.x, pointer.y, "right"), touch: pointer?.touch, ceiling: -places.right.y / places.right.scale, floor: (height - places.right.y) / places.right.scale, lamp: light.strength ? toPage(light.x, light.y, "right") : null, wide: leftBox.offsetWidth > 0 };
      const scenery = surround(around);
      for (const one of [old, now]) {
        one?.resident.sky?.step(passed, scenery, places);
        one?.resident.step(passed, near);
      }
      if (wet?.busy) wet.step(passed, soaked());
      paint(around);
      if (now) moodBox.dataset.mood = now.resident.mood;
      root.dataset.falling = String(falling());
    },
    tap(x, y) {
      now?.resident.tap(toPage(x, y, "right"));
      wet?.tap(x - box.left, y - box.top);
      now?.resident.sky?.tap?.(x - box.left, y - box.top);
      const side = x < window.innerWidth / 2 && parts.some(({ name }) => name === "left") ? "left" : "right";
      const [px, py] = toPage(x, y, side);
      const near = parts.filter(({ name }) => sideOf(name) === side).map((part) => ({ ...part, away: part.foliage.distance(px, py) })).sort((a, b) => a.away - b.away);
      const [{ foliage }] = near;
      const [most, few] = scene.shed ?? [4, 2];
      foliage.shed(px, py, foliage.poke(px, py) ? most + Math.floor(Math.random() * 3) : few);
      const { shake } = scene;
      if (shake)
        for (const { data: { tops }, foliage: { poke } } of parts)
          for (const { root: [rx, ry] } of tops.filter((_, i, all) => i % Math.ceil(all.length / 4) === 0)) poke(rx, ry, shake);
      waited = 1;
    },
    destroy() {
      gone = true;
      painter.destroy();
      canvas.remove();
      root.removeAttribute("data-live");
      delete root.dataset.falling;
      delete moodBox.dataset.mood;
    },
  };
}
