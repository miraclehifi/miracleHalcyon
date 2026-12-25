// 冬天飘的、落的东西（season-scenes.md"插画版"）：雪花、震落时扬起的雪末、霜晶、融雪的水滴，以及灯照在雪地上的一片暖色。
// 雪花的位置在着色器里按时间算，点一下时附近的被推开、再回到原来的路线；雪末和水滴数量少，在这里逐个算。坐标为画布上的 CSS 像素
import { clamp, smooth } from "./motion";
import type { Bench } from "./painter";
import { LIGHTING, LIGHTING_NAMES, lightUp, NO_GLARE } from "./rain";
import type { Around } from "./wet";

export interface FlakeLayer {
  count: number; // 1440×819 时画多少片
  size: [number, number]; // 半径
  speed: [number, number]; // 像素每秒
  alpha: number;
  crystal?: boolean; // 看得出六个角
  floor?: number; // 夜里灯照不到时还剩多少
}
export interface SnowLook {
  layers: FlakeLayer[];
  night: boolean;
  color: [number, number, number];
}

const PUSHES = 3;
const PUSH_RISE = 0.22;
const PUSH_FALL = 2.6;
export const PUSH_LIFE = PUSH_RISE + PUSH_FALL;
// 推力：很快推开，慢慢回去
export const pushAt = (age: number) => smooth(0, PUSH_RISE, age) * (1 - smooth(PUSH_RISE, PUSH_LIFE, age));

const FLAKE_VERTEX = `#version 300 es
in vec4 p; in vec2 t;
uniform vec2 canvas, size, speed; uniform float ratio, clock; uniform vec4 push[${PUSHES}];
out vec2 uv; out vec2 at; out float rank; out float turn;
void main(){
  vec2 view=canvas/ratio; float z=p.z, r=mix(size.x,size.y,z*z), span=view.y+40.;
  float fallen=clock*mix(speed.x,speed.y,z)+p.y*span, y=mod(fallen,span)-20.;
  float lane=fract(p.x+floor(fallen/span)*.618);
  float x=lane*(view.x+80.)-40.+sin(clock*(.35+p.y*.5)+p.x*40.)*(9.+16.*z)+sin(y*.011+p.y*9.)*14.;
  vec2 q=vec2(x,y);
  for(int i=0;i<${PUSHES};i++){ vec2 d=q-push[i].xy; float far=length(d); q+=(d/max(far,1.)*push[i].z+vec2(0.,-.25*push[i].z))*exp(-far*far/22000.)*push[i].w; }
  at=q; uv=t; rank=p.w; turn=clock*(p.y-.5)*.9+p.x*6.;
  vec2 g=(q+t*(r+1.))*ratio/canvas; gl_Position=vec4(g.x*2.-1.,1.-g.y*2.,0.,1.);
}`;
const FLAKE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; in vec2 at; in float rank; in float turn; out vec4 o;
uniform float alpha, crystal; uniform vec3 color;
${LIGHTING}
void main(){
  float r=length(uv), a=smoothstep(1.,.35,r);
  if(crystal>0.){
    float side=mod(atan(uv.y,uv.x)+turn,1.0472)-.5236, along=r*cos(side), off=abs(r*sin(side)), px=fwidth(r);
    float arm=smoothstep(.07+px,.07,off)*step(r,.95);
    float twig=smoothstep(.06+px,.06,abs(off-(.95-along)*.55-.02))*step(.42,along)*step(along,.86)*step(off,.3);
    a=max(arm,twig*.9)*smoothstep(1.,.9,r);
  }
  float near=lampAt(at);
  a*=alpha*clear(at)*litAt(at);
  o=vec4(mix(color,vec3(1.,.89,.70),night*smoothstep(.08,.45,near))*a,a);
}`;
const BIT_VERTEX = `#version 300 es
in vec4 p; in vec4 t; uniform vec2 canvas; uniform float ratio; out vec2 uv; out vec2 at; out vec2 info;
void main(){ at=p.xy; uv=p.zw; info=t.xy; vec2 g=p.xy*ratio/canvas; gl_Position=vec4(g.x*2.-1.,1.-g.y*2.,0.,1.); }`;
const BIT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; in vec2 at; in vec2 info; out vec4 o; uniform vec3 color;
${LIGHTING}
void main(){
  float r=length(uv);
  if(info.y>1.5){ float a=info.x*pow(max(0.,1.-r),1.6)*clear(at); o=vec4(vec3(.89,.67,.36)*a,a*.6); return; }
  float a=info.x*smoothstep(1.,.3,r)*clear(at)*max(litAt(at),.55);
  if(info.y>.5) a=info.x*(smoothstep(1.,.75,r)*.55+smoothstep(.5,.1,length(uv-vec2(.25,-.35)))*.45)*clear(at);
  o=vec4(mix(color,vec3(1.,.89,.70),night*smoothstep(.08,.45,lampAt(at)))*a,a);
}`;

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  weight: number; // 越大落得越快
  drop: number; // 水滴落到哪；0 为不是水滴
}
const MOST_BITS = 220;

export interface Snowfall {
  readonly bits: number;
  readonly pushed: number; // 此刻最强的一处推力，0–1
  step(seconds: number): void;
  front(around: Around, alpha: number, pool?: { y: number; scale: number }): void; // pool 为雪地的高度：夜里灯照出一片暖色
  push(x: number, y: number): void;
  burst(x: number, y: number, count: number, scale: number): void; // 扬起一小团雪末
  glitter(x: number, y: number, count: number, scale: number): void; // 抖下霜晶，慢慢飘
  drip(x: number, y: number, ground: number, scale: number): void;
}

export function createSnowfall(bench: Bench, look: SnowLook, random: () => number = Math.random): Snowfall {
  const { gl, link, vertexArray, attribute, quads } = bench;
  const between = (low: number, high: number) => low + (high - low) * random();
  const most = Math.max(1, ...look.layers.map(({ count }) => count));
  const flake = link(FLAKE_VERTEX, FLAKE_FRAGMENT, ["canvas", "ratio", "clock", "size", "speed", "push", "alpha", "crystal", "color", ...LIGHTING_NAMES]);
  const flakes = vertexArray();
  const seeds = new Float32Array(most * 16);
  const corners = new Float32Array(most * 8);
  for (let i = 0; i < most; i++) {
    const seed = [random(), random(), random(), i / most];
    for (let corner = 0; corner < 4; corner++) {
      seeds.set(seed, i * 16 + corner * 4);
      corners.set([corner >> 1 ? 1 : -1, corner & 1 ? 1 : -1], i * 8 + corner * 2);
    }
  }
  attribute(flake.program, "p", 4, seeds, gl.STATIC_DRAW);
  attribute(flake.program, "t", 2, corners, gl.STATIC_DRAW);
  quads(most);
  const bit = link(BIT_VERTEX, BIT_FRAGMENT, ["canvas", "ratio", "color", ...LIGHTING_NAMES]);
  const cloud = vertexArray();
  const place = new Float32Array((MOST_BITS + 1) * 16);
  const info = new Float32Array((MOST_BITS + 1) * 16);
  const placeBuffer = attribute(bit.program, "p", 4, place, gl.DYNAMIC_DRAW);
  const infoBuffer = attribute(bit.program, "t", 4, info, gl.DYNAMIC_DRAW);
  quads(MOST_BITS + 1);

  let clock = random() * 200;
  let bits: Bit[] = [];
  const pushes = Array.from({ length: PUSHES }, () => ({ x: 0, y: 0, age: PUSH_LIFE }));
  const throwBits = (count: number, make: () => Bit) => {
    for (let i = 0; i < count && bits.length < MOST_BITS; i++) bits.push(make());
  };

  return {
    get bits() {
      return bits.length;
    },
    get pushed() {
      return Math.max(...pushes.map(({ age }) => pushAt(age)));
    },
    step(seconds) {
      clock += seconds;
      for (const push of pushes) push.age = Math.min(PUSH_LIFE, push.age + seconds);
      const splashes: Bit[] = [];
      for (const b of bits) {
        b.age += seconds;
        b.vy += (b.weight - b.vy * (b.drop ? 0.2 : 2.6)) * seconds;
        b.vx *= Math.exp(-seconds * (b.drop ? 0 : 2.2));
        b.x += b.vx * seconds;
        b.y += b.vy * seconds;
        if (b.drop && b.y > b.drop) {
          b.age = b.life;
          splashes.push(b);
        }
      }
      bits = bits.filter(({ age, life }) => age < life);
      for (const { x, drop, size } of splashes) throwBits(3, () => ({ x, y: drop, vx: between(-26, 26), vy: between(-46, -20), size: size * 0.55, age: 0, life: between(0.25, 0.45), weight: 420, drop: 0 }));
    },
    push(x, y) {
      const oldest = pushes.reduce((a, b) => (b.age > a.age ? b : a));
      Object.assign(oldest, { x, y, age: 0 });
    },
    burst(x, y, count, scale) {
      throwBits(count, () => {
        const angle = between(Math.PI * 1.05, Math.PI * 1.95);
        const speed = between(12, 74) * scale;
        return { x: x + between(-7, 7) * scale, y: y + between(-3, 3) * scale, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.7, size: between(0.8, 2.6) * scale, age: 0, life: between(0.5, 1.3), weight: between(60, 170) * scale, drop: 0 };
      });
    },
    glitter(x, y, count, scale) {
      throwBits(count, () => ({ x: x + between(-60, 60) * scale, y: y + between(-34, 34) * scale, vx: between(-14, 14) * scale, vy: between(-6, 16) * scale, size: between(0.7, 1.7) * scale, age: -between(0, 0.35), life: between(1.4, 3), weight: between(40, 90) * scale, drop: 0 }));
    },
    drip(x, y, ground, scale) {
      throwBits(1, () => ({ x, y, vx: 0, vy: 0, size: 2.1 * scale, age: 0, life: 4, weight: 640 * scale, drop: ground }));
    },
    front(around, alpha, pool) {
      const { width, height, ratio, lamp } = around;
      if (look.layers.length) {
        const crowd = clamp((width * height) / (1440 * 819), 0.34, 1);
        gl.useProgram(flake.program);
        gl.uniform2f(flake.at.canvas, gl.canvas.width, gl.canvas.height);
        gl.uniform1f(flake.at.ratio, ratio);
        gl.uniform1f(flake.at.clock, clock);
        gl.uniform3f(flake.at.color, ...look.color);
        gl.uniform4fv(flake.at.push, new Float32Array(pushes.flatMap(({ x, y, age }) => [x, y, 120, pushAt(age)])));
        gl.bindVertexArray(flakes);
        for (const { count, size, speed, alpha: strong, crystal, floor = 0 } of look.layers) {
          lightUp(gl, flake.at, around, NO_GLARE, { night: look.night, floor });
          gl.uniform2f(flake.at.size, size[0], size[1]);
          gl.uniform2f(flake.at.speed, speed[0], speed[1]);
          gl.uniform1f(flake.at.alpha, strong * alpha);
          gl.uniform1f(flake.at.crystal, crystal ? 1 : 0);
          gl.drawElements(gl.TRIANGLES, Math.ceil(count * crowd) * 6, gl.UNSIGNED_SHORT, 0);
        }
      }
      let count = 0;
      const lay = (x: number, y: number, wide: number, tall: number, strong: number, kind: number) => {
        for (let corner = 0; corner < 4; corner++) {
          const [u, v] = [corner >> 1 ? 1 : -1, corner & 1 ? 1 : -1];
          place.set([x + u * wide, y + v * tall, u, v], count * 16 + corner * 4);
          info.set([strong * alpha, kind, 0, 0], count * 16 + corner * 4);
        }
        count++;
      };
      if (pool && lamp.strength) lay(lamp.x, pool.y, 330 * pool.scale, 54 * pool.scale, 0.78 * lamp.strength * (1 - smooth(140, 560, (pool.y - lamp.y) / pool.scale)), 2);
      for (const { x, y, size, age, life, drop, vy } of bits) {
        if (age < 0) continue;
        const twinkle = drop ? 1 : 0.7 + 0.3 * Math.sin(age * 19 + x);
        lay(x, y, size, drop ? size * (1 + Math.min(1.4, vy / 260)) : size, drop ? smooth(0, 0.3, age) * 0.9 : (1 - smooth(0.45, 1, age / life)) * twinkle, drop ? 1 : 0);
      }
      if (!count) return;
      gl.useProgram(bit.program);
      gl.uniform2f(bit.at.canvas, gl.canvas.width, gl.canvas.height);
      gl.uniform1f(bit.at.ratio, ratio);
      gl.uniform3f(bit.at.color, ...look.color);
      lightUp(gl, bit.at, around, NO_GLARE, { night: look.night, floor: 0.4 });
      gl.bindVertexArray(cloud);
      gl.bindBuffer(gl.ARRAY_BUFFER, placeBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, place, 0, count * 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, infoBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, info, 0, count * 16);
      gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, 0);
    },
  };
}
