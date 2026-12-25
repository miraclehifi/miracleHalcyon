// 居民的动作：只给出关键帧，播放由 residents.ts 负责。坐标以脚下为原点、脸朝右
export type Idle = "blink" | "tilt" | "hop" | "ruffle" | "ear" | "tail" | "nibble" | "shiver" | "glance" | "sway";
export interface Move {
  part: string; // 造型里的哪一部分
  frames: Keyframe[];
  ms: number;
}

const turn = (...angles: number[]) => angles.map((angle) => ({ transform: `rotate(${angle}deg)` }));
const shift = (...points: [number, number][]) => points.map(([x, y]) => ({ translate: `${x}px ${y}px` }));
const blink = [1, 0.1, 1].map((scale) => ({ transform: `scaleY(${scale})` }));

export const IDLES: Record<Idle, Move> = {
  blink: { part: ".eyes", frames: blink, ms: 220 },
  tilt: { part: ".head", frames: turn(0, 9, 9, -4, 0), ms: 1900 },
  hop: { part: ".act", frames: shift([0, 0], [0, -4], [0, 0], [0, -3], [0, 0]), ms: 520 },
  ruffle: { part: ".act", frames: [1, 1.05, 0.98, 1.04, 0.99, 1].map((scale) => ({ transform: `scale(${scale}, ${2 - scale})` })), ms: 640 },
  ear: { part: ".ear", frames: turn(0, -10, 3, -7, 0), ms: 620 },
  tail: { part: ".tail-swing", frames: turn(0, 5, -4, 2, 0), ms: 1800 },
  nibble: { part: ".nut, .head", frames: shift([0, 0], [-0.6, -1], [0, 0], [-0.6, -1], [0, 0], [-0.6, -1], [0, 0]), ms: 900 },
  shiver: { part: ".act", frames: shift([0, 0], [0.8, 0], [-0.8, 0], [0.8, 0], [-0.6, 0], [0.4, 0], [0, 0]), ms: 420 },
  glance: { part: ".gaze", frames: shift([0, 0], [-6, 0], [-6, 0], [-6, -1], [0, 0]), ms: 2600 },
  sway: { part: ".act", frames: turn(0, -2.5, 0, 2, 0), ms: 3200 },
};
export const FLICK: Move = { part: ".tail-swing", frames: turn(0, 14, -12, 9, -5, 0), ms: 900 };

const at = (x: number, y: number, angle = 0, squash = 1): Keyframe => ({
  transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle}deg) scale(${(2 - squash).toFixed(2)}, ${squash})`,
});

// 飞走：先蹬一下，再斜着飞出屏幕；distance 为到屏幕边的距离，rise 为升高多少
export const flight = (distance: number, rise: number): Keyframe[] => [
  at(0, 0, -12),
  at(distance * 0.14, -rise * 0.3, -24),
  at(distance * 0.45, -rise * 0.62, -14),
  at(distance * 0.72, -rise * 0.78, -10),
  at(distance, -rise, -18),
];
// 飞回来：滑翔下来，落下前抬起身子
export const landing = (distance: number, rise: number): Keyframe[] => [
  at(-distance, -rise, 14),
  at(-distance * 0.5, -rise * 0.5, 12),
  at(-distance * 0.16, -rise * 0.06 - 8, 0),
  at(0, 0, -10),
];
// 一跳一跳：count 跳走完 distance
export function hops(distance: number, count: number, height: number): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let i = 0; i < count; i++) {
    const step = distance / count;
    frames.push(at(step * i, 0, 0, 0.88), at(step * (i + 0.5), -height, i % 2 ? 2 : -4, 1.06));
  }
  return [...frames, at(distance, 0, 0, 0.94)];
}
export const sink = (depth: number): Keyframe[] => [at(0, 0), at(0, -2, 0, 1.06), at(0, depth, 0, 0.9)];
export const rise = (depth: number): Keyframe[] => [at(0, depth, 0, 0.9), at(0, depth * 0.55), at(0, depth * 0.55), at(0, -2, 0, 1.05), at(0, 0)];
export const fading = (frames: Keyframe[], from: number, to: number): Keyframe[] =>
  frames.map((frame, i) => ({ ...frame, opacity: from + (to - from) * (i / (frames.length - 1)) ** (to > from ? 0.5 : 2) }));
