// 水珠（season-scenes.md"插画版 · 春季"，03、04）：挂在枝条和花瓣尖上攒大再落下；叶伞的叶尖滴水、叶面溅起小水花。
// 坐标为画布上的 CSS 像素；挂在哪由枝叶和居民每帧给出，落到水上交给 wet.ts 起涟漪
import type { Point } from "./kitten-rig";
import { clamp, smooth } from "./motion";
import type { Bench } from "./painter";

const MOST = 72; // 同时画多少滴
const GRAVITY = 1500;
const HANG_GLOW = 0.1; // 夜里没被灯照到时还剩多少
const ROOF_GLOW = 0.5; // 叶伞上的水反着天光，暗处也看得见
const VERTEX = `#version 300 es
in vec4 p; in vec4 t; uniform vec2 canvas; uniform float ratio; out vec2 at; out vec4 info;
void main(){ at=p.xy; info=vec4(p.zw,t.xy); vec2 q=p.xy*ratio/canvas; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); }`;
// 上尖下圆的一滴：边缘深、底部透光、右上一点高光；info 为滴内坐标、不透明度、暗处剩多少
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at; in vec4 info; out vec4 o; uniform vec4 lamp; uniform float night;
void main(){
  vec2 q=info.xy; float v=(q.y-.3)/.66;
  float wide=q.y>.3?.66*sqrt(max(0.,1.-v*v)):.66*pow(smoothstep(-1.,.3,q.y),1.25);
  float px=max(fwidth(q.x),.02), body=smoothstep(px,-px,abs(q.x)-wide)*smoothstep(1.,.96-px,q.y);
  float rim=smoothstep(.62,1.,length(vec2(q.x/.66,min(v,1.))));
  float near=lamp.w*pow(1.-smoothstep(0.,260.,distance(at,lamp.xy)),1.35);
  float glow=smoothstep(.9,.1,length((q-vec2(-.12,.62))/vec2(.5,.3))), spark=smoothstep(1.,.45,length((q-vec2(.2,.08))/vec2(.2,.24)));
  vec3 edge=mix(vec3(.38,.48,.61),mix(vec3(.13,.18,.29),vec3(.45,.27,.2),near),night), inner=mix(vec3(.8,.88,.94),mix(vec3(.4,.48,.66),vec3(1.,.84,.68),near),night), white=mix(vec3(1.),mix(vec3(.82,.88,1.),vec3(1.,.96,.88),near),night);
  vec3 c=mix(mix(edge,inner,clamp(1.-rim+glow*.7,0.,1.)),white,max(spark,glow*.45));
  float a=body*max(mix(.5,.85,rim),spark)*info.z*mix(1.,clamp(near*1.8+info.w,0.,1.),night);
  o=vec4(c*a,a);
}`;

// 居民头顶的遮挡（叶伞）：叶尖、叶面从叶尖到叶根的上沿、脚下的地面
export interface Roof {
  tip: Point;
  edge: Point[];
  ground: number;
  dry?: boolean; // 脚下是木板，滴下去不起涟漪
}
export interface Shower {
  hang: (Point | null)[]; // 每处水珠此刻在哪；null 为那朵花正缺着一瓣
  roof: Roof | null;
  zoom: number;
  raining: boolean;
  below(x: number, from: number): { y: number; wet: boolean }; // 从这里掉下去会落到哪，是不是水面
  ripple(x: number, y: number, big: number): void;
}
interface Bead {
  grown: number; // 0 还没有，1 要掉了
  pace: number;
  wait: number;
  size: number;
}
interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  until: number; // 落到这个高度为止
  wet: boolean;
  splash: boolean; // 溅起来的小水点
  age: number;
  glow: number;
}
export interface Beads {
  readonly count: number;
  step(seconds: number, shower: Shower): void;
  knock(x: number, y: number): void; // 点一下：附近的水珠都抖落
  draw(around: { ratio: number; lamp: { x: number; y: number; strength: number } }, night: boolean): void;
}

export function createBeads({ gl, link, vertexArray, attribute, quads }: Bench, random: () => number): Beads {
  const between = (low: number, high: number) => low + (high - low) * random();
  const { program, at } = link(VERTEX, FRAGMENT, ["canvas", "ratio", "lamp", "night"]);
  const array = vertexArray();
  const place = new Float32Array(MOST * 16);
  const info = new Float32Array(MOST * 16);
  const placeBuffer = attribute(program, "p", 4, place, gl.DYNAMIC_DRAW);
  const infoBuffer = attribute(program, "t", 4, info, gl.DYNAMIC_DRAW);
  quads(MOST);

  const fresh = (first: boolean): Bead => ({ grown: first ? random() * 0.8 : 0, pace: 1 / between(4, 9), wait: first ? 0 : between(1, 7), size: between(3.4, 4.8) });
  const beads: Bead[] = [];
  let spots: (Point | null)[] = [];
  let leafDrip = { grown: 0.4, pace: 1 / 2.2 };
  let roof: Roof | null = null;
  let splashIn = 0;
  let drops: Drop[] = [];
  let zoom = 1;
  let shaken: Point | null = null;

  const splash = (x: number, y: number, count: number, glow: number, lively: number) => {
    for (let i = 0; i < count; i++) drops.push({ x, y, vx: between(-46, 46) * lively, vy: between(-120, -60) * lively, size: between(0.9, 1.5), until: y + 3, wet: false, splash: true, age: 0, glow });
  };
  const fall = ([x, y]: Point, size: number, glow: number, land: { y: number; wet: boolean }) => drops.push({ x, y, vx: 0, vy: 20, size, until: Math.max(land.y, y + 6), wet: land.wet, splash: false, age: 0, glow });

  return {
    get count() {
      return beads.filter(({ grown }) => grown > 0).length + drops.length;
    },
    knock(x, y) {
      shaken = [x, y];
    },
    step(seconds, { hang, roof: over, zoom: scale, raining, below, ripple }) {
      zoom = scale;
      spots = hang;
      roof = over;
      while (beads.length < hang.length) beads.push(fresh(true));
      hang.forEach((spot, i) => {
        const bead = beads[i];
        if (!spot) return void (bead.grown = 0);
        if ((bead.wait -= seconds) > 0 || (!raining && !bead.grown)) return;
        bead.grown += bead.pace * seconds;
        const hit = shaken && bead.grown > 0.25 && Math.hypot(spot[0] - shaken[0], spot[1] - shaken[1]) < 170 * zoom;
        if (bead.grown < 1 && !hit) return;
        fall(spot, bead.size * Math.sqrt(Math.min(1, bead.grown)), HANG_GLOW, below(spot[0], spot[1]));
        beads[i] = fresh(false);
      });
      if (roof && raining) {
        leafDrip.grown += leafDrip.pace * seconds;
        if (leafDrip.grown >= 1 || (shaken && leafDrip.grown > 0.2)) {
          fall(roof.tip, 4.4, ROOF_GLOW, { y: roof.ground, wet: !roof.dry });
          leafDrip = { grown: 0, pace: 1 / between(1.7, 3.4) };
        }
        splashIn -= seconds;
        if (splashIn < 0 || shaken) {
          const { edge } = roof;
          for (let n = shaken ? 6 : 1; n > 0; n--) {
            const u = random() * (edge.length - 1.001);
            const i = Math.floor(u);
            splash(edge[i][0] + (edge[i + 1][0] - edge[i][0]) * (u - i), edge[i][1] + (edge[i + 1][1] - edge[i][1]) * (u - i), 2, ROOF_GLOW * 0.8, shaken ? 1.5 : 1);
          }
          splashIn = between(0.08, 0.24);
        }
      }
      shaken = null;
      for (const d of drops) {
        d.age += seconds;
        d.vy += (d.splash ? 620 : GRAVITY) * zoom * seconds;
        d.x += d.vx * seconds;
        d.y += d.vy * seconds;
      }
      const landed = drops.filter(({ y, vy, until }) => vy > 0 && y >= until);
      if (landed.length) drops = drops.filter((d) => !landed.includes(d));
      for (const { x, until, wet, splash: small, size, glow } of landed) {
        if (small) continue;
        if (wet) ripple(x, until, size / 4.4);
        splash(x, until, 2, glow, 0.8);
      }
      if (drops.length > MOST) drops.splice(0, drops.length - MOST);
    },
    draw({ ratio, lamp }, night) {
      let used = 0;
      // 上缘在 y 处的一滴
      const put = (x: number, y: number, halfWide: number, tall: number, alpha: number, glow: number) => {
        if (used >= MOST || alpha <= 0) return;
        for (let corner = 0; corner < 4; corner++) {
          const u = corner >> 1 ? 1 : -1;
          const v = corner & 1 ? 1 : -1;
          const i = used * 16 + corner * 4;
          place[i] = x + u * halfWide;
          place[i + 1] = y + ((v + 1) / 2) * tall;
          place[i + 2] = u;
          place[i + 3] = v;
          info[i] = alpha;
          info[i + 1] = glow;
        }
        used++;
      };
      const hanging = ([x, y]: Point, size: number, grown: number, glow: number) => {
        const r = size * zoom * Math.sqrt(clamp(grown, 0, 1));
        put(x, y - r * 0.7, r * 1.35, r * (2.3 + 0.7 * smooth(0.7, 1, grown)), smooth(0, 0.18, grown), glow);
      };
      spots.forEach((spot, i) => spot && beads[i]?.grown > 0 && hanging(spot, beads[i].size, beads[i].grown, HANG_GLOW));
      if (roof) hanging(roof.tip, 4.4, leafDrip.grown, ROOF_GLOW);
      for (const { x, y, vy, size, splash: small, age, glow } of drops) {
        const r = size * zoom;
        const tall = r * (small ? 2.2 : 2.4 + clamp(vy / 260, 0, 2.4));
        put(x, y - tall, r * (small ? 1.2 : 1.1), tall, small ? 1 - smooth(0.15, 0.45, age) : 1, glow);
      }
      if (!used) return;
      gl.useProgram(program);
      gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
      gl.uniform1f(at.ratio, ratio);
      gl.uniform4f(at.lamp, lamp.x, lamp.y, 1, lamp.strength);
      gl.uniform1f(at.night, night ? 1 : 0);
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, placeBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, place, 0, used * 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, infoBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, info, 0, used * 16);
      gl.drawElements(gl.TRIANGLES, used * 6, gl.UNSIGNED_SHORT, 0);
    },
  };
}
