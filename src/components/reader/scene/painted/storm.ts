// 夏天的雨（season-scenes.md"插画版"）：07 雷雨又粗又直，一阵大一阵小；08 远雷更密，隔二十秒以上远处一角微微亮一下。
// 地上的水花、点一下溅起的水花都在着色器里算；坐标为画布上的 CSS 像素
import { firstFlash, flashAt, FLASH_PEAK, nextFlash } from "../weather/sky";
import { surgeAt } from "../weather/rain";
import { clamp } from "./motion";
import type { Bench } from "./painter";
import { createRain, type Glare, LIGHTING, LIGHTING_NAMES, lightUp, NO_GLARE, type RainLook } from "./rain";
import type { Around } from "./wet";

const DROPS = 1300; // 1440×819 时最多画多少根
export const STORM: RainLook = {
  slant: 0.05,
  night: false,
  floor: 0,
  layers: [
    { part: 0.2, len: [70, 130], wide: [0.5, 0.9], speed: [760, 980], alpha: [0.1, 0.24], color: [0.52, 0.62, 0.68] }, // 远处的雨：细、淡、慢
    { part: 0.2, len: [44, 92], wide: [1, 1.9], speed: [1000, 1500], alpha: [0.16, 0.44], color: [0.435, 0.545, 0.604] },
    { part: 0.075, len: [70, 120], wide: [1.6, 2.5], speed: [1350, 1750], alpha: [0.38, 0.66], color: [1, 1, 1] },
  ],
};
export const THUNDER: RainLook = {
  slant: 0.06,
  night: true,
  floor: 0.1,
  layers: [
    { part: 0.8, len: [46, 96], wide: [0.5, 1], speed: [720, 1050], alpha: [0.28, 0.6], color: [0.6, 0.69, 0.81] },
    { part: 0.22, len: [40, 84], wide: [1.2, 1.9], speed: [1150, 1500], alpha: [0.5, 0.9], color: [0.72, 0.8, 0.9] },
  ],
};

const SPLASHES = 90;
const BURSTS = 4;
const EACH = 18; // 一次溅起多少滴，头两个是水圈
const SPLASH_VERTEX = `#version 300 es
in vec4 p; in vec2 t; uniform vec2 canvas; uniform float ratio, clock, zoom;
out vec2 q; out vec2 at; flat out vec4 info; out float px;
void main(){
  float run=clock/mix(.55,1.05,p.z)+p.y, turn=floor(run), d=fract(p.z*7.3+turn*.381), k=mix(.5,1.05,d)*zoom;
  vec2 view=canvas/ratio, foot=vec2(fract(p.x+turn*.618)*view.x, view.y-mix(82.,8.,d)*zoom);
  q=vec2(t.x*17.,mix(6.,-19.,t.y)); at=foot+q*k; px=1./(k*ratio);
  info=vec4(fract(run)/.62,p.w,fract(p.x*13.7+turn*.27),0.);
  vec2 g=at/view; gl_Position=vec4(g.x*2.-1.,1.-g.y*2.,0.,1.);
}`;
const SPLASH_FRAGMENT = `#version 300 es
precision highp float;
in vec2 q; in vec2 at; flat in vec4 info; in float px; out vec4 o; uniform float amount, part; uniform vec3 color;
${LIGHTING}
void main(){
  float age=info.x; if(age>=1.) discard;
  float a=(1.-smoothstep(.2,1.,length(q/vec2(7.+4.*age,2.))))*.45*(1.-age);
  float far=length(q/vec2(1.,.25)), ring=min(abs(far-15.*sqrt(age)),abs(far-15.*sqrt(max(age-.3,0.)))+step(age,.3)*9.);
  a=max(a,(1.-smoothstep(.4,1.2+px*2.,ring))*.7*(1.-age));
  for(int i=0;i<5;i++){
    float s=fract(info.z*(3.7+float(i)*5.1)+float(i)*.37), side=(float(i)-2.)*.36+(s-.5)*.5, high=(7.+9.*s)*(1.-abs(side)*.55);
    vec2 drop=vec2(side*15.*age,-high*4.*age*(1.-age)); float size=.55+.65*s;
    a=max(a,(1.-smoothstep(size-px*.6,size+px*.9,length((q-drop)*vec2(1.,.8))))*(1.-age*age));
  }
  a*=smoothstep(0.,.12,amount*1.12-info.y/part)*clear(at)*mix(1.,litAt(at)*1.1+.12,night);
  o=vec4(color*a,a);
}`;
const BURST_VERTEX = `#version 300 es
in vec4 p; in vec2 t; uniform vec2 canvas; uniform float ratio; uniform vec4 bursts[${BURSTS}];
out vec2 q; out vec2 at; flat out vec4 info; out float px;
void main(){
  vec4 one=bursts[int(p.w)]; vec2 view=canvas/ratio, half_; float s=one.w, life=p.z<.5?.95:.72, age=one.z/life;
  vec2 mid=one.xy, dir=vec2(1.,0.);
  if(p.z<.5){ float r=mix(4.,58.-26.*p.x,sqrt(clamp(age-p.x*.18,0.,1.))); half_=vec2(r+3.,r*.34+3.); info=vec4(age-p.x*.18,0.,r,0.); }
  else {
    float a=-1.5708+(fract(p.x+s)-.5)*2.5, v=mix(95.,270.,fract(p.y+s*3.1)), T=one.z;
    vec2 speed=vec2(cos(a),sin(a))*v; mid+=speed*T+vec2(0.,410.*T*T); vec2 now=speed+vec2(0.,820.*T);
    dir=normalize(now); float size=mix(1.3,3.1,fract(p.x*5.3+s)); half_=vec2(size*(1.+length(now)*.0032),size)+1.; info=vec4(age,1.,size,0.);
  }
  q=t*half_; at=mid+dir*q.x+vec2(-dir.y,dir.x)*q.y; px=1./ratio; if(age>=1.||one.z<0.) at=vec2(-99.);
  if(info.y>.5) q=t;
  vec2 g=at/view; gl_Position=vec4(g.x*2.-1.,1.-g.y*2.,0.,1.);
}`;
const BURST_FRAGMENT = `#version 300 es
precision highp float;
in vec2 q; in vec2 at; flat in vec4 info; in float px; out vec4 o; uniform vec3 color, edge;
${LIGHTING}
void main(){
  float age=clamp(info.x,0.,1.), a; vec3 c=color;
  if(info.y<.5){ float away=abs(length(q/vec2(1.,.3))-info.z); a=(1.-smoothstep(.5,2.+px,away))*.8*(1.-age)*step(.001,info.x); c=mix(edge,color,smoothstep(.2,-.4,q.y/max(info.z*.3,1.))); }
  else { float r=length(q*vec2(1.,1.+.35*q.x)); a=(1.-smoothstep(.72,1.,r))*(1.-smoothstep(.55,1.,age)); c=mix(color,edge,smoothstep(.25,.95,r)*.75); }
  a*=max(clear(at),.5)*mix(1.,.62+.38*litAt(at),night);
  o=vec4(c*a,a);
}`;

// 远处一亮，枝叶背着光沉成剪影：只压暗已经画上的枝叶，再把被照亮的云垫到它们后面
const SHADE_VERTEX = `#version 300 es
in vec4 p; in vec2 t; uniform vec2 canvas; uniform vec3 spot; out vec2 q;
void main(){ q=t; vec2 g=(spot.xy+t*spot.z)/canvas; gl_Position=vec4(g.x*2.-1.,1.-g.y*2.,0.,1.)+p*0.; }`;
const SHADE_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 q; out vec4 o; uniform float deep;
void main(){ float a=deep*smoothstep(1.,.25,length(q)); o=vec4(vec3(.035,.066,.1)*a,a); }`;
export function createSilhouette({ gl, link, vertexArray, attribute, quads }: Bench) {
  const { program, at } = link(SHADE_VERTEX, SHADE_FRAGMENT, ["canvas", "spot", "deep"]);
  const array = vertexArray();
  attribute(program, "p", 4, new Float32Array(16), gl.STATIC_DRAW);
  attribute(program, "t", 2, new Float32Array([-1, -1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  quads(1);
  // 位置与半径为画布像素；cloud 画被照亮的云
  return ({ x, y, radius }: { x: number; y: number; radius: number }, deep: number, cloud: () => void) => {
    gl.useProgram(program);
    gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
    gl.uniform3f(at.spot, x, y, radius);
    gl.uniform1f(at.deep, deep);
    gl.bindVertexArray(array);
    gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE);
    cloud();
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
}

export interface Storm {
  readonly flash: number; // 0–0.35，此刻远处有多亮
  readonly glare: Glare;
  tap(x: number, y: number): void;
  step(seconds: number, around: Around, corner: { x: number; y: number; scale: number }): void; // corner 为闪电亮起的地方
  front(around: Around, alpha: number): void;
}

export function createStorm(bench: Bench, look: RainLook, random: () => number = Math.random): Storm {
  const { gl, link, vertexArray, attribute, quads } = bench;
  const drawRain = createRain(bench, DROPS, random);
  // 每个四边形四个角共用一份种子
  const field = (program: WebGLProgram, count: number, seedOf: (i: number) => number[], bottom: number) => {
    const array = vertexArray();
    const seeds = new Float32Array(count * 16);
    const corners = new Float32Array(count * 8);
    for (let i = 0; i < count; i++) {
      const seed = seedOf(i);
      for (let corner = 0; corner < 4; corner++) {
        seeds.set(seed, i * 16 + corner * 4);
        corners.set([corner >> 1 ? 1 : -1, corner & 1 ? 1 : bottom], i * 8 + corner * 2);
      }
    }
    attribute(program, "p", 4, seeds, gl.STATIC_DRAW);
    attribute(program, "t", 2, corners, gl.STATIC_DRAW);
    quads(count);
    return array;
  };
  const splash = link(SPLASH_VERTEX, SPLASH_FRAGMENT, ["canvas", "ratio", "clock", "zoom", "amount", "part", "color", ...LIGHTING_NAMES]);
  const splashes = field(splash.program, SPLASHES, (i) => [random(), random(), random(), i / SPLASHES], 0);
  const burst = link(BURST_VERTEX, BURST_FRAGMENT, ["canvas", "ratio", "bursts", "color", "edge", ...LIGHTING_NAMES]);
  const drops = field(burst.program, BURSTS * EACH, (i) => [i % EACH < 2 ? i % EACH : random(), random(), i % EACH < 2 ? 0 : 1, Math.floor(i / EACH)], -1);

  let clock = random() * 40;
  let untilFlash = firstFlash(random()); // 距下一次闪电的秒数，负数为已开始
  let flash = 0;
  let glare = NO_GLARE;
  let force = 1;
  let next = 0;
  const bursts = Array.from({ length: BURSTS }, () => [0, 0, 9, 0]); // x, y, 过了多久, 种子

  return {
    get flash() {
      return flash;
    },
    get glare() {
      return glare;
    },
    tap(x, y) {
      bursts[next] = [x, y, 0, random()];
      next = (next + 1) % BURSTS;
    },
    step(seconds, _, { x, y, scale }) {
      clock += seconds;
      force = look.night ? 0.86 + 0.14 * surgeAt(clock * 0.6) : 0.3 + 0.7 * surgeAt(clock); // 白天一阵大一阵小
      for (const one of bursts) one[2] += seconds;
      untilFlash -= seconds;
      flash = look.night ? flashAt(-untilFlash) : 0;
      if (untilFlash < -2.3) untilFlash = nextFlash(random()) - 2.2;
      glare = flash ? { x, y, radius: 430 * scale, strength: flash / FLASH_PEAK } : NO_GLARE;
    },
    front(around, alpha) {
      const { width, height, ratio } = around;
      const crowd = clamp((width * height) / (1440 * 819), 0.3, 1); // 屏幕小就少画些
      const zoom = clamp(window.innerHeight / 819, 0.8, 1.4);
      const enter = ({ program, at }: typeof splash) => {
        gl.useProgram(program);
        gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
        gl.uniform1f(at.ratio, ratio);
        lightUp(gl, at, around, glare, look);
        if (look.night) gl.uniform3f(at.color, 0.72, 0.81, 0.92);
        else gl.uniform3f(at.color, 1, 1, 1);
      };
      drawRain(look, around, { clock, amount: alpha * force, crowd, glare });
      enter(splash);
      gl.uniform1f(splash.at.clock, clock);
      gl.uniform1f(splash.at.zoom, zoom);
      gl.uniform1f(splash.at.amount, alpha * (0.45 + 0.55 * force));
      const part = (look.night ? 0.45 : 1) * clamp(width / 1440, 0.34, 1);
      gl.uniform1f(splash.at.part, part);
      gl.bindVertexArray(splashes);
      gl.drawElements(gl.TRIANGLES, Math.ceil(SPLASHES * part) * 6, gl.UNSIGNED_SHORT, 0);
      if (bursts.every(([, , age]) => age > 1)) return;
      enter(burst);
      gl.uniform4fv(burst.at.bursts, bursts.flat());
      if (look.night) gl.uniform3f(burst.at.edge, 0.42, 0.54, 0.7);
      else gl.uniform3f(burst.at.edge, 0.43, 0.56, 0.64);
      gl.bindVertexArray(drops);
      gl.drawElements(gl.TRIANGLES, BURSTS * EACH * 6, gl.UNSIGNED_SHORT, 0);
    },
  };
}
