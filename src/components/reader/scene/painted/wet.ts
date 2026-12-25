// 雨与水面（season-scenes.md"插画版"，03、04、11、12）：雨丝、水洼或湖面上的涟漪、浮着的花瓣叶子和它的倒影。水珠见 beads.ts。
// 坐标为画布上的 CSS 像素。雨丝的位置全在着色器里按时间算；水洼本身画在远景里，这里只要知道它们在哪
import { createBeads, type Roof } from "./beads";
import type { Point } from "./kitten-rig";
import type { Bench, FoliageView, Painter } from "./painter";
import { clamp, smooth } from "./motion";
import { createPuppet } from "./puppet";

const DROPS = 1100; // 1440×819 时画多少根（最多那种）
const RAIN_VERTEX = `#version 300 es
in vec4 p; in vec2 t;
uniform vec2 canvas; uniform float ratio, clock, slant; uniform vec2 len, wide, speed;
out float along; out float rank; out float depth; out vec2 at; out float thin;
void main(){
  vec2 view=canvas/ratio; float z=p.z;
  float L=mix(len.x,len.y,z), span=view.y+L+40., fallen=clock*mix(speed.x,speed.y,z)+p.y*span, y=mod(fallen,span)-L-20.;
  float x=fract(p.x+floor(fallen/span)*.618)*(view.x+slant*view.y+60.)-30.-slant*y;
  float w=mix(wide.x,wide.y,z); thin=min(1.,w*ratio/1.5); w=max(w,1.5/ratio);
  at=vec2(x-slant*L*t.y+t.x*w*.5, y+L*t.y); along=t.y; rank=p.w; depth=z;
  vec2 q=at/view; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);
}`;
const LAMP = `uniform vec4 beacon;
float lampAt(vec2 q, float r){ return max(lamp.w*pow(1.-smoothstep(0.,r,distance(q,lamp.xy)),1.35), beacon.w*pow(1.-smoothstep(0.,r,distance(q,beacon.xy)),1.35)); }
float clear(vec2 q){ float away=999.; for(int i=0;i<4;i++){ vec4 r=text[i]; if(r.z<=r.x) continue; away=min(away,length(max(max(r.xy-q,q-r.zw),0.))); } return mix(.12,1.,smoothstep(0.,46.,away)); }`;
const RAIN_FRAGMENT = `#version 300 es
precision highp float;
in float along; in float rank; in float depth; in vec2 at; in float thin; out vec4 o;
uniform vec4 lamp; uniform vec4 text[4]; uniform vec2 alpha; uniform vec3 color; uniform float amount, night, part, slant;
uniform vec4 roof; uniform vec2 under; // 叶伞：左端、右端 | 中间拱起多高、脚下的高度
${LAMP}
// 顺着雨的来路往上找，被叶子挡住的不画
float dry(vec2 q){
  if(roof.z<=roof.x) return 1.;
  float x=q.x+slant*(q.y-(roof.y+roof.w)*.5), k=(x-roof.x)/(roof.z-roof.x);
  float top=mix(roof.y,roof.w,k)-under.x*4.*k*(1.-k);
  return 1.-smoothstep(0.,.05,k)*smoothstep(1.,.95,k)*smoothstep(top-3.,top+3.,q.y)*step(q.y,under.y);
}
void main(){
  float near=lampAt(at,260.);
  float a=mix(alpha.x,alpha.y,depth)*smoothstep(0.,.45,along)*smoothstep(1.,.86,along)*thin*clear(at)*dry(at);
  a*=smoothstep(0.,.12,amount*1.12-rank/part); // 依次出现、依次收住
  a*=mix(1.,clamp(near*1.7+.07,0.,1.),night);
  vec3 c=mix(color,vec3(1.,.863,.651),night*smoothstep(.12,.4,near));
  o=vec4(c*a,a);
}`;
const WATER_VERTEX = `#version 300 es
in vec4 p; in vec4 t; uniform vec2 canvas; uniform float ratio; out vec2 at; out vec4 info;
void main(){ at=p.xy; info=vec4(p.zw,t.xy); vec2 q=p.xy*ratio/canvas; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); }`;
// 一圈圈扁椭圆，上缘亮、下缘暗，断断续续；info 为圆内坐标、进行到哪、强弱（负数是灯在水里的倒影）
const WATER_FRAGMENT = `#version 300 es
precision highp float;
in vec2 at; in vec4 info; out vec4 o;
uniform vec4 lamp; uniform vec4 text[4]; uniform float amount, night;
${LAMP}
void main(){
  float r=length(info.xy);
  if(info.w<0.){ float a=-info.w*(.34*exp(-r*r*3.4)+.5*exp(-r*r*22.)); o=vec4(vec3(1.,.8,.47)*a,a)*amount; return; }
  float px=fwidth(r), turn=atan(info.y,info.x), t=info.z, line=0.;
  for(int i=0;i<3;i++){
    float ring=t-float(i)*.24; if(ring<=.02) continue;
    float broken=smoothstep(-.75,.1,sin(turn*2.+float(i)*2.4+info.w*40.));
    line+=smoothstep(px*1.9,0.,abs(r-ring*.94))*broken*(1.-float(i)*.25)*(1.-smoothstep(.55,1.,ring));
  }
  float up=smoothstep(.35,-.35,info.y/max(r,.001));
  float a=line*min(1.,fract(info.w)*mix(.75,1.3,up))*clear(at)*amount;
  a*=mix(1.,clamp(lampAt(at-vec2(0.,70.),260.)*1.8+.26,0.,1.),night);
  vec3 c=mix(mix(vec3(.42,.53,.63),vec3(.09,.14,.23),night),mix(vec3(1.),vec3(1.,.875,.62),night),up);
  o=vec4(c*a,a);
}`;

export interface Puddles {
  list: number[][]; // 稿中的中心 x, y | 半宽 | 半高
  night: boolean;
  lake?: { top: number; low: number }; // 底部是一整片湖：远处、近处的水面在稿中的 y；有它时不看 list
  slant?: number; // 雨丝斜多少
  floats?: number; // 浮的是哪一种（createWet 的第几份 Afloat）
}
interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Around {
  width: number;
  height: number;
  ratio: number;
  lamp: { x: number; y: number; strength: number }; // CSS 像素
  beacon?: { x: number; y: number; strength: number } | null; // 场景里的另一盏灯（船灯）
  text: Rect[];
}
export interface Soaked extends Pick<Around, "width" | "height"> {
  hang: (Point | null)[]; // 枝上挂水珠的地方
  roof: Roof | null; // 居民头顶的伞
}
export interface Wet {
  readonly busy: boolean; // 还有雨，得接着画
  readonly floating: number;
  rain(puddles: Puddles | null, instant: boolean): void; // null 为停雨，已有的渐渐收住
  land(x: number, y: number): void; // 花瓣落到水上
  tap(x: number, y: number): void;
  step(seconds: number, area: Soaked): void;
  back(around: Around): void; // 在枝条后面：水面
  front(around: Around): void; // 在最前面：雨丝
}
interface Ripple {
  x: number;
  y: number;
  size: number;
  age: number;
  life: number;
  strength: number;
}
interface Floater {
  x: number;
  y: number;
  vx: number;
  angle: number;
  age: number;
  life: number;
  grow: number; // 从天上落下的直接在，自己冒出来的慢慢显出来
  phase: number; // 同一堆的一起漂
}
// 图集与里面的几块：单片花瓣、整朵花
export interface Afloat {
  size: number[];
  petals: number[][];
  blooms: number[][];
  scale?: number; // 图集里每个像素合多少稿像素
  most?: number; // 同时最多浮多少片（不算整朵的）
}

const PETALS = 18; // 同时最多浮多少片
const BLOOMS = 2; // 另有两个位置留给整朵的花
const RIPPLES = 48;
const RATE = 13; // 1440 宽时每秒起几圈涟漪
const LAKE_RATE = 30;
// 远处的雨：淡、细、密，连成一层雾，画在枝条后面
const FAR = { part: 0.62, len: [44, 92], wide: [0.6, 1], speed: [300, 430], alpha: [0.07, 0.19], color: [0.5, 0.59, 0.68], night: false };
const LAYERS = [
  { part: 0.3, len: [16, 34], wide: [0.7, 1.2], speed: [430, 640], alpha: [0.2, 0.46], color: [0.435, 0.541, 0.639], night: false },
  { part: 0.055, len: [30, 46], wide: [1.1, 1.6], speed: [640, 800], alpha: [0.35, 0.62], color: [1, 1, 1], night: false },
  { part: 1, len: [16, 36], wide: [0.7, 1.3], speed: [430, 720], alpha: [0.35, 0.85], color: [0.624, 0.706, 0.839], night: true },
];

const makeRain = ({ gl, link, vertexArray, attribute, quads }: Bench, random: () => number) => {
  const { program, at } = link(RAIN_VERTEX, RAIN_FRAGMENT, ["canvas", "ratio", "clock", "slant", "len", "wide", "speed", "lamp", "text", "alpha", "color", "amount", "night", "part", "roof", "under", "beacon"]);
  const array = vertexArray();
  const seeds = new Float32Array(DROPS * 16);
  const corners = new Float32Array(DROPS * 8);
  for (let i = 0; i < DROPS; i++) {
    const seed = [random(), random(), random(), i / DROPS];
    for (let corner = 0; corner < 4; corner++) {
      seeds.set(seed, i * 16 + corner * 4);
      corners.set([corner >> 1 ? 1 : -1, corner & 1], i * 8 + corner * 2);
    }
  }
  attribute(program, "p", 4, seeds, gl.STATIC_DRAW);
  attribute(program, "t", 2, corners, gl.STATIC_DRAW);
  quads(DROPS);
  return { program, at, array };
};
const makeWater = ({ gl, link, vertexArray, attribute, quads }: Bench) => {
  const { program, at } = link(WATER_VERTEX, WATER_FRAGMENT, ["canvas", "ratio", "lamp", "text", "amount", "night", "beacon"]);
  const array = vertexArray();
  const place = attribute(program, "p", 4, new Float32Array((RIPPLES + 1) * 16), gl.DYNAMIC_DRAW);
  const info = attribute(program, "t", 4, new Float32Array((RIPPLES + 1) * 16), gl.DYNAMIC_DRAW);
  quads(RIPPLES + 1);
  return { program, at, array, place, info };
};

// 湖面上漂到文字（季节入口）附近的淡下去
const clearOf = (text: Rect[], x: number, y: number) => 0.15 + 0.85 * smooth(4, 40, Math.min(999, ...text.map(({ left, top, right, bottom }) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)))));

export function createWet(painter: Painter, image: HTMLImageElement, kinds: Afloat | Afloat[], random: () => number = Math.random): Wet {
  const { bench } = painter;
  const { gl } = bench;
  const between = (low: number, high: number) => low + (high - low) * random();
  const rain = makeRain(bench, random);
  const water = makeWater(bench);
  const beads = createBeads(bench, random);
  // 每种浮物一张网格：前一半是倒影，后一半是它自己
  const launch = ({ size, petals, blooms, scale = 0.3, most = PETALS }: Afloat) => {
    const petalOf = (i: number) => (i < most ? petals[i % petals.length] : blooms[(i - most) % blooms.length]);
    const sheet = createPuppet(size, Array.from({ length: (most + BLOOMS) * 2 }, (_, n) => n % (most + BLOOMS)).map((i) => ({ from: petalOf(i), art: [0, 0, petalOf(i)[2], petalOf(i)[3]], cols: 1, rows: 1 })));
    return { petalOf, sheet, view: painter.addFoliage(image, sheet) as FoliageView, scale, most, floaters: Array.from({ length: most + BLOOMS }, (): Floater | null => null) };
  };
  const fleets = [kinds].flat().map(launch);
  let fleet = fleets[0];

  let puddles: Puddles | null = null;
  let last: Puddles | null = null; // 停雨时水面还要收尾
  let amount = 0;
  let clock = random() * 50;
  let due = 0;
  let zoom = 1; // 远景铺满视口时放大了多少
  let ripples: Ripple[] = [];
  const place = new Float32Array((RIPPLES + 1) * 16);
  const info = new Float32Array((RIPPLES + 1) * 16);
  const boxes = new Float32Array(16);
  let ready = false;
  let next = 0;
  let bandTop = 0; // 水面的上下沿
  let bandLow = 0;
  let roof: Roof | null = null;
  let area = { width: 0, height: 0 };

  // 稿坐标 → 画布：远景以底边中央为准铺满
  const toView = (x: number, y: number, { width, height }: Pick<Around, "width" | "height">) => [width / 2 + (x - 720) * zoom, height - (819 - y) * zoom];
  const somewhere = (around: Pick<Around, "width" | "height">, least = 0) => {
    if (last!.lake) return [random() * around.width, bandTop + (bandLow - bandTop) * random() ** 0.8];
    const list = last!.list.filter(([, , , ry]) => ry >= least);
    const areas = list.map(([, , rx, ry]) => rx * ry);
    let pick = random() * areas.reduce((sum, area) => sum + area, 0);
    const [cx, cy, rx, ry] = list[Math.max(0, areas.findIndex((area) => (pick -= area) < 0))];
    const angle = random() * 6.283;
    const out = Math.sqrt(random()) * 0.82;
    return toView(cx + Math.cos(angle) * rx * out, cy + Math.sin(angle) * ry * out, around);
  };
  const ripple = (x: number, y: number, wide: number, life: number, strength: number) => {
    ripples.push({ x, y, size: wide, age: 0, life, strength });
    if (ripples.length > RIPPLES) ripples.shift();
  };
  const float = (x: number, y: number, grow: number, phase = random() * 6.28, i = fleet.floaters.indexOf(null)) => {
    const { floaters, most } = fleet;
    if (i < 0 || (i >= most && floaters[i])) i = next = (next + 1) % most;
    floaters[i] = { x, y, vx: between(-3, 3), angle: between(0, 6.28), age: 0, life: between(11, 19), grow, phase };
  };
  // 三五片聚成一堆；whole 为带一朵整花的那堆
  const cluster = (around: Pick<Around, "width" | "height">, whole: number) => {
    let [x, y] = somewhere(around, 12); // 小水洼里放不下
    for (let n = 0; (whole >= 0 || last!.lake) && n < 8 && ((whole >= 0 && Math.abs(x / around.width - 0.5) > 0.3) || Math.abs(x - (roof ? (roof.edge[0][0] + roof.edge[roof.edge.length - 1][0]) / 2 : -999)) < 100 * zoom); n++) [x, y] = somewhere(around, 12); // 整花别藏在两侧枝条后面，也别压在居民脚下
    const phase = random() * 6.28;
    if (whole >= 0) float(x, y, 0, phase, fleet.most + whole);
    for (let n = 2 + Math.floor(random() * 3), turn = random() * 6.28; n > 0; n--) {
      turn += between(1.2, 2.4);
      const out = between(whole >= 0 ? 20 : 9, 34) * zoom;
      float(x + Math.cos(turn) * out, clamp(y + Math.sin(turn) * out * 0.3, bandTop, bandLow), 0, phase);
    }
  };
  // 水洼里正对着 x 的那处；没有水就落在草上
  const below = (x: number, area: Pick<Around, "width" | "height">) => {
    if (last?.lake) return { y: between(bandTop, bandLow), wet: true };
    for (const [cx, cy, rx, ry] of last?.list ?? []) {
      const [px, py] = toView(cx, cy, area);
      const off = (x - px) / (rx * zoom);
      if (Math.abs(off) < 0.9) return { y: py + between(-0.6, 0.6) * ry * zoom * Math.sqrt(1 - off * off), wet: true };
    }
    return { y: between(bandTop, bandLow), wet: false };
  };
  const falls = (at: Record<string, WebGLUniformLocation | null>, around: Around, layers: typeof LAYERS) => {
    shared(at, around);
    gl.uniform1f(at.clock, clock);
    gl.uniform1f(at.slant, last!.slant ?? 0.22);
    gl.uniform1f(at.amount, amount);
    if (roof) {
      const [a, b] = [roof.edge[0], roof.edge[roof.edge.length - 1]].sort((one, other) => one[0] - other[0]);
      gl.uniform4f(at.roof, a[0], a[1], b[0], b[1]);
      gl.uniform2f(at.under, (a[1] + b[1]) / 2 - Math.min(...roof.edge.map(([, y]) => y)), roof.ground);
    } else gl.uniform4f(at.roof, 0, 0, 0, 0);
    gl.bindVertexArray(rain.array);
    const crowd = clamp((around.width * around.height) / (1440 * 819), 0.3, 1); // 屏幕小就少画些
    for (const layer of layers) {
      if (layer.night !== last!.night) continue;
      const part = layer.part * crowd;
      gl.uniform1f(at.part, part);
      gl.uniform2f(at.len, layer.len[0], layer.len[1]);
      gl.uniform2f(at.wide, layer.wide[0], layer.wide[1]);
      gl.uniform2f(at.speed, layer.speed[0], layer.speed[1]);
      gl.uniform2f(at.alpha, layer.alpha[0], layer.alpha[1]);
      gl.uniform3f(at.color, layer.color[0], layer.color[1], layer.color[2]);
      gl.drawElements(gl.TRIANGLES, Math.ceil(DROPS * part) * 6, gl.UNSIGNED_SHORT, 0);
    }
  };
  const shared = (at: Record<string, WebGLUniformLocation | null>, { lamp, text, ratio, beacon }: Around) => {
    gl.uniform4f(at.beacon, beacon?.x ?? 0, beacon?.y ?? 0, 1, beacon?.strength ?? 0);
    gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(at.ratio, ratio);
    gl.uniform4f(at.lamp, lamp.x, lamp.y, 1, lamp.strength);
    boxes.fill(0);
    text.slice(0, 4).forEach(({ left, top, right, bottom }, i) => boxes.set([left, top, right, bottom], i * 4));
    gl.uniform4fv(at.text, boxes);
    gl.uniform1f(at.night, last!.night ? 1 : 0);
  };

  return {
    get busy() {
      return Boolean(puddles) || amount > 0;
    },
    get floating() {
      return fleet.floaters.filter(Boolean).length;
    },
    rain(to, instant) {
      puddles = to;
      if (to) last = to;
      const next = fleets[to?.floats ?? fleets.indexOf(fleet)];
      if (next !== fleet) {
        fleet.floaters.fill(null);
        fleet = next;
        ready = false; // 换一种浮物，重新撒一遍
      }
      if (instant) amount = to ? 1 : 0;
      if (to && !ready) due = 0;
      if (!to) ready = false;
    },
    land(x, y) {
      if (!puddles) return;
      float(x, y, 1);
      ripple(x, y, between(16, 24) * zoom, 1.3, 0.8);
    },
    tap(x, y) {
      if (!puddles || !ready) return;
      beads.knock(x, y);
      const at = y > bandTop ? y : below(x, area).y; // 点在空中，就荡开它正下方的水
      ripple(x, at, 128 * zoom, 2.6, 0.99);
      for (const f of fleet.floaters) if (f && Math.abs(f.x - x) < 190 * zoom) f.vx += (f.x < x ? -1 : 1) * 46 * (1 - Math.abs(f.x - x) / (190 * zoom));
    },
    step(seconds, around) {
      const { width, height, hang } = around;
      ({ roof } = around);
      area = around;
      const { floaters, most } = fleet;
      const lake = last?.lake;
      // 湖画在远景里，窄屏时远景铺满整页（PaintedAutumn.astro），水面跟它对齐
      zoom = Math.max(window.innerWidth / 1440, (lake && window.innerWidth < 1280 ? height : window.innerHeight) / 819);
      bandTop = height - (lake ? 819 - lake.top : 74) * zoom;
      bandLow = height - (lake ? 819 - lake.low : 14) * zoom;
      clock += seconds;
      amount = clamp(amount + (puddles ? seconds : -seconds) / 1.7, 0, 1);
      if (!amount) {
        ripples = [];
        fleet.floaters.fill(null);
        return;
      }
      if (puddles && !ready) {
        ready = true;
        for (const whole of width < 700 ? [0, -1] : [0, -1, 1, -1]) cluster(around, whole);
        if (lake) for (let n = (most * Math.min(1, width / 1440)) / 4 - (width < 700 ? 2 : 4); n > 0; n--) cluster(around, -1);
      }
      beads.step(seconds, { hang, roof, zoom, raining: Boolean(puddles), below: (x) => below(x, around), ripple: (x, y, big) => ripple(x, y, between(17, 25) * big * zoom, 1.4, 0.9) });
      due -= seconds * (puddles ? 1 : 0);
      if (puddles && due <= 0) {
        due = between(0.4, 1.6) / ((lake ? LAKE_RATE : RATE) * Math.max(0.35, width / 1440));
        const [x, y] = somewhere(around);
        const near = clamp((y - bandTop) / (bandLow - bandTop), 0, 1);
        if (x > -20 && x < width + 20) {
          // 小的多，偶尔有一圈大的
          const big = random() ** 3;
          ripple(x, y, (lake ? 6 + 20 * near : 11 + 17 * near) * (0.75 + 1.9 * big) * zoom, between(1, 1.4) + 0.9 * big, between(0.75, 0.98));
        }
      }
      for (const one of ripples) one.age += seconds / one.life;
      ripples = ripples.filter(({ age }) => age < 1);
      floaters.forEach((f, i) => {
        if (!f) return;
        f.age += seconds;
        f.grow = Math.min(1, f.grow + seconds / 1.2);
        f.vx += (2.6 * Math.sin(clock * 0.31 + f.phase) - f.vx) * (1 - Math.exp(-seconds * 1.1)); // 被涟漪推开后慢慢停下
        f.x += f.vx * seconds;
        f.angle += f.vx * seconds * 0.012;
        if (f.age < f.life && f.x > -30 && f.x < width + 30) return;
        floaters[i] = null;
        if (puddles && i >= most) cluster(around, i - most);
        else if (puddles && floaters.filter(Boolean).length < (lake ? most * 0.7 * Math.min(1, width / 1440) : 7)) cluster(around, -1);
      });
    },
    back(around) {
      if (!amount || !last) return;
      gl.useProgram(rain.program);
      if (!last.night) falls(rain.at, around, [FAR]);
      place.fill(0);
      const put = (i: number, x: number, y: number, w: number, h: number, progress: number, strength: number) => {
        for (let corner = 0; corner < 4; corner++) {
          const u = corner >> 1 ? 1 : -1;
          const v = corner & 1 ? 1 : -1;
          const at = i * 16 + corner * 4;
          place[at] = x + u * w;
          place[at + 1] = y + v * h;
          place[at + 2] = u;
          place[at + 3] = v;
          info[at] = progress;
          info[at + 1] = strength;
        }
      };
      ripples.forEach(({ x, y, size: wide, age, strength }, i) => put(i, x, y, wide, wide * 0.27, 1 - (1 - age) ** 1.7 + age * 0.35, strength));
      const { lamp, height } = around;
      // 灯靠近水面时，水里有它的倒影
      const mirrored = last.night ? lamp.strength * smooth(height - 330 * zoom, height - 150 * zoom, lamp.y) : 0;
      if (mirrored) put(RIPPLES, lamp.x, height - 34 * zoom, 150 * zoom, 15 * zoom, 0, -mirrored);
      gl.useProgram(water.program);
      shared(water.at, around);
      gl.uniform1f(water.at.amount, smooth(0, 1, amount));
      gl.bindVertexArray(water.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, water.place);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, place);
      gl.bindBuffer(gl.ARRAY_BUFFER, water.info);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, info);
      gl.drawElements(gl.TRIANGLES, (RIPPLES + 1) * 6, gl.UNSIGNED_SHORT, 0);

      const { floaters, sheet: petalSheet, petalOf } = fleet;
      floaters.forEach((f, i) => {
        if (!f) return petalSheet.pose(i, null), petalSheet.pose(floaters.length + i, null);
        const [, , w, h] = petalOf(i);
        const near = clamp((f.y - bandTop) / (bandLow - bandTop), 0, 1);
        const scale = fleet.scale * zoom * (last!.lake ? 0.5 + 0.45 * near : 0.75 + 0.35 * near);
        const bob = Math.sin(clock * 1.7 + i * 2.1);
        const c = Math.cos(f.angle);
        const s = Math.sin(f.angle);
        const alpha = smooth(0, 1, f.grow) * (1 - smooth(f.life - 2, f.life, f.age)) * smooth(0, 1, amount) * (last!.lake ? clearOf(around.text, f.x, f.y) : 1);
        // 平躺在水上：竖直方向压扁，随水轻轻起伏
        const lying = (px: number, py: number): Point => {
          const dx = (px - w / 2) * scale;
          const dy = (py - h / 2) * scale;
          return [f.x + dx * c - dy * s, f.y + bob * 0.7 + (dx * s + dy * c) * (0.5 + 0.05 * bob)];
        };
        petalSheet.pose(floaters.length + i, lying, 1, alpha);
        // 倒影在下方，上下颠倒，随水纹左右晃
        const deep = (Math.min(w, h) * scale) / 2;
        petalSheet.pose(i, (px, py) => {
          const [x, y] = lying(px, py);
          return [x + 1.6 * zoom * Math.sin(clock * 2.3 + y * 0.6), f.y + deep * 0.95 - (y - f.y) * 0.8];
        }, 0.8, alpha * 0.42);
      });
      fleet.view.draw({ x: 0, y: 0, scale: around.ratio });
    },
    front(around) {
      if (!amount || !last) return;
      beads.draw(around, last.night);
      gl.useProgram(rain.program);
      falls(rain.at, around, LAYERS);
    },
  };
}
