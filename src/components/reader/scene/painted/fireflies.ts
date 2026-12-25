// 06 的萤火虫（season-scenes.md"插画版"）：一明一灭、慢慢地飞，把旁边的叶子照亮；点一下散开，过几秒聚回。
// 第一只（lead）在右侧枝头附近飞，小影子跟着它。位置在这里算，光画在显卡里；坐标为画布上的 CSS 像素
import type { Point } from "./kitten-rig";
import { clamp, smooth } from "./motion";
import type { Bench, Place } from "./painter";
import type { Around } from "./wet";

// 稿中的位置 x, y 与大小；第一只另算
const HOMES = [[1300, 176, 1.25], [1098, 560, 1], [330, 470, 1], [286, 610, 0.8], [388, 640, 1.1], [470, 700, 0.7], [1048, 640, 1.2], [960, 590, 0.8], [905, 690, 1], [1180, 712, 0.9], [62, 430, 0.8], [360, 90, 0.7], [1062, 130, 0.8], [600, 610, 0.7], [780, 640, 0.6], [208, 744, 1], [1395, 430, 0.9], [548, 730, 0.9], [1260, 430, 0.8], [1010, 730, 0.7]];
// 远处林边的小光点：小而暗、成一条带，不拖尾，把近处几只大的衬出远近
const FAR = [[452, 668, 0.3], [505, 690, 0.36], [566, 662, 0.28], [622, 700, 0.34], [668, 676, 0.3], [716, 694, 0.38], [742, 660, 0.26], [806, 684, 0.34], [858, 664, 0.28], [886, 702, 0.36], [942, 676, 0.32], [990, 694, 0.3], [418, 704, 0.34], [1030, 666, 0.28]];
const SMALL = 8; // 手机上几只
const HOMING = 0.9; // 聚回的快慢
const DRAG = 1.5;
const TEXT_SOFT = 46;
const TEXT_ALPHA = 0.14;

export interface Fly {
  x: number;
  y: number;
  bright: number;
}
interface Flight extends Fly {
  home: Point;
  ox: number; // 被惊散后的偏移
  oy: number;
  vx: number;
  vy: number;
  size: number;
  reach: number;
  rate: number;
  phase: number;
  blink: number;
  heading: Point; // 朝哪飞，尾迹拖在反方向
}
export interface Fireflies {
  readonly flies: readonly Fly[];
  step(seconds: number, around: Around, right: Place): void; // right 为右侧枝条的稿原点与缩放，CSS 像素
  tap(x: number, y: number): void;
}

// 亮得快、暗得慢，灭着的时间约占四成
export const beatAt = (t: number): number => (t < 0.16 ? smooth(0, 0.16, t) : 1 - smooth(0.16, 0.62, t));

export function createFireflies(random: () => number = Math.random): Fireflies {
  const between = (low: number, high: number) => low + (high - low) * random();
  let clock = random() * 50;
  let flies: Flight[] = [];
  let sized = "";

  // 左右两侧的跟着枝条走，中间的按宽度铺开；手机上只留几只，都放在文字以外
  const settleIn = ({ width, height, text }: Around, { x: left, y: top, scale }: Place) => {
    const wide = width >= 1280;
    const list = wide ? [...HOMES, ...FAR] : HOMES.slice(0, SMALL);
    const inText = ([x, y]: Point) => text.some(({ left, top, right, bottom }) => x > left - 34 && x < right + 34 && y > top - 34 && y < bottom + 34);
    const onPerch = ([x, y]: Point) => x > left + 1190 * scale && y > top + 130 * scale && y < top + 370 * scale; // 小影子待的地方只留它跟着的那只
    const homeOf = ([x, y]: number[]): Point => {
      if (wide) {
        const across = x < 400 ? x * scale : x > 1040 ? width - (1440 - x) * scale : 400 * scale + ((x - 400) / 640) * (width - 800 * scale);
        return [across, height - (819 - y) * scale];
      }
      let spot: Point = [0, 0];
      for (let tries = 0; tries < 16; tries++) {
        spot = [between(0.06, 0.94) * width, between(0.1, 0.94) * height];
        if (!inText(spot) && !onPerch(spot)) break;
      }
      return spot;
    };
    flies = list.map((spot, i) => ({
      ...(flies[i] ?? { ox: 0, oy: 0, vx: 0, vy: 0, phase: random() * 100, rate: between(0.14, 0.3), blink: between(3.4, 6.5), heading: (i < HOMES.length ? [-1, 0] : [0, 0]) as Point }),
      x: 0,
      y: 0,
      bright: 0,
      home: homeOf(spot),
      size: spot[2] * (wide ? clamp(scale, 0.85, 1.25) : 0.85),
      reach: spot[2] < 0.5 ? between(6, 16) : between(16, 40),
    }));
  };

  return {
    get flies() {
      return flies;
    },
    tap(x, y) {
      for (const fly of flies) {
        const dx = fly.x - x || between(-1, 1);
        const dy = fly.y - y || between(-1, 1);
        const away = Math.hypot(dx, dy);
        const push = 430 * Math.exp(-away / 340);
        fly.vx += (dx / away) * push + between(-50, 50);
        fly.vy += (dy / away) * push - between(10, 70);
      }
    },
    step(seconds, around, right) {
      clock += seconds;
      const now = `${around.width}×${around.height}×${right.scale.toFixed(3)}`;
      if (now !== sized) settleIn(around, right);
      sized = now;
      const drag = Math.exp(-seconds * DRAG);
      flies.forEach((fly, i) => {
        fly.vx = (fly.vx - fly.ox * HOMING * seconds) * drag;
        fly.vy = (fly.vy - fly.oy * HOMING * seconds) * drag;
        fly.ox += fly.vx * seconds;
        fly.oy += fly.vy * seconds;
        const t = clock * fly.rate + fly.phase;
        const [px, py] = [fly.x, fly.y];
        if (i) {
          fly.x = fly.home[0] + fly.ox + (Math.sin(t * 2.1) + 0.6 * Math.sin(t * 3.7 + 1)) * fly.reach;
          fly.y = fly.home[1] + fly.oy + (Math.cos(t * 1.7) + 0.5 * Math.sin(t * 4.3 + 2)) * fly.reach * 0.55;
        } else {
          // 沿着枝条上方慢慢来回，忽高忽低
          const along = 1288 + 44 * Math.sin(clock * 0.21) + 12 * Math.sin(clock * 0.83 + 1);
          const high = 192 + 13 * Math.sin(clock * 0.57) + 7 * Math.sin(clock * 1.31 + 2);
          fly.x = right.x + along * right.scale + fly.ox;
          fly.y = right.y + high * right.scale + fly.oy;
        }
        if (seconds && px && i < HOMES.length) {
          const [dx, dy] = [fly.x - px, fly.y - py];
          const far = Math.hypot(dx, dy);
          const turn = 1 - Math.exp(-seconds * 3);
          if (far > 0.01) fly.heading = [fly.heading[0] + (dx / far - fly.heading[0]) * turn, fly.heading[1] + (dy / far - fly.heading[1]) * turn];
        }
        const flight = Math.min(0.75, Math.hypot(fly.vx, fly.vy) / 160); // 受惊时亮着
        const beat = beatAt((clock / fly.blink + fly.phase * 7) % 1);
        const away = Math.min(Infinity, ...around.text.map((r) => Math.hypot(Math.max(r.left - fly.x, 0, fly.x - r.right), Math.max(r.top - fly.y, 0, fly.y - r.bottom))));
        fly.bright = Math.max(i ? 0.1 : 0.55, beat, flight) * (TEXT_ALPHA + (1 - TEXT_ALPHA) * smooth(0, TEXT_SOFT, away));
      });
    },
  };
}

const MOST = HOMES.length + FAR.length;
const VERTEX = `#version 300 es
in vec4 p; in vec4 t; uniform vec2 canvas; uniform float ratio, spread;
out vec2 q; flat out vec4 info;
void main(){ q=t.xy*spread; info=vec4(p.zw,t.zw); vec2 at=(p.xy+q*p.w)*ratio/canvas; gl_Position=vec4(at.x*2.-1.,1.-at.y*2.,0.,1.); }`;
// 先照亮叶子（只作用于已经画了东西的地方），再画虫子自己的光
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 q; flat in vec4 info; out vec4 o; uniform float mode;
void main(){
  float b=info.x, r=length(q);
  if(mode<1.5){
    float k=b*.62*pow(1.-smoothstep(0.,62.,r),1.6);
    o=vec4(mode<.5?vec3(.7,.9,.12):vec3(.27,.35,.08),0.)*k; return;
  }
  vec4 c=vec4(0.);
  float halo=.24*b*(1.-smoothstep(4.,44.,r)); c=vec4(vec3(.81,.91,.42)*halo,halo);
  float mid=.6*b*(1.-smoothstep(1.,15.,r)); c=c*(1.-mid)+vec4(vec3(.9,.957,.54)*mid,mid);
  vec2 back=-info.zw; vec2 side=vec2(-back.y,back.x);
  for(int i=1;i<6;i++){
    float d=float(i); vec2 at=back*(7.+5.6*d)+side*(sin(d*.62)*5.);
    float a=(1.-smoothstep(.35,1.35,distance(q,at)))*.62*b*(1.-d*.13);
    c=c*(1.-a)+vec4(vec3(.875,.94,.54)*a,a);
  }
  float core=(1.-smoothstep(1.5,3.1,r))*smoothstep(.1,.45,b); c=c*(1.-core)+vec4(vec3(.992,1.,.863)*core,core);
  o=c;
}`;

// 画在枝叶和居民之后
export function createFlyLight({ gl, link, vertexArray, attribute, quads }: Bench) {
  const { program, at } = link(VERTEX, FRAGMENT, ["canvas", "ratio", "spread", "mode"]);
  const array = vertexArray();
  const places = new Float32Array(MOST * 16);
  const corners = new Float32Array(MOST * 16);
  const placeBuffer = attribute(program, "p", 4, places, gl.DYNAMIC_DRAW);
  const cornerBuffer = attribute(program, "t", 4, corners, gl.DYNAMIC_DRAW);
  quads(MOST);
  return (flies: readonly Fly[], ratio: number, alpha: number) => {
    (flies as readonly Flight[]).forEach(({ x, y, bright, size, heading }, i) => {
      for (let corner = 0; corner < 4; corner++) {
        places.set([x, y, bright * alpha, size], i * 16 + corner * 4);
        corners.set([corner >> 1 ? 1 : -1, corner & 1 ? 1 : -1, heading[0], heading[1]], i * 16 + corner * 4);
      }
    });
    gl.useProgram(program);
    gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(at.ratio, ratio);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, placeBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, places);
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, corners);
    const paint = (mode: number, spread: number) => {
      gl.uniform1f(at.mode, mode);
      gl.uniform1f(at.spread, spread);
      gl.drawElements(gl.TRIANGLES, flies.length * 6, gl.UNSIGNED_SHORT, 0);
    };
    gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE); // 叶子原色加亮
    paint(0, 64);
    gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE, gl.ZERO, gl.ONE); // 再染一层黄绿
    paint(1, 64);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    paint(2, 48);
  };
}
