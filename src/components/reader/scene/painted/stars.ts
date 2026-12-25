// 14 寒星的天空（season-scenes.md"插画版"）：远景里画好的星不动，这里另有二十来颗一明一灭；点一下，或隔一阵子，划过一颗流星。
// 坐标为画布上的 CSS 像素；离文字近的自动变淡
import type { Point } from "./kitten-rig";
import { smooth } from "./motion";
import type { Bench } from "./painter";
import { LIGHTING, LIGHTING_NAMES, lightUp, NO_GLARE } from "./rain";
import type { Around } from "./wet";

const STARS = 24;
const CROSSING = 1.15; // 一颗流星划多久
const TRAVEL: Point = [-430, 172]; // 宽屏上划多远
const TAIL = 0.42; // 尾巴占全程多少
const VERTEX = `#version 300 es
in vec4 p; in vec4 t; uniform vec2 canvas; uniform float ratio; out vec2 uv; out vec2 at; out vec2 info;
void main(){ at=p.xy; uv=p.zw; info=t.xy; vec2 g=p.xy*ratio/canvas; gl_Position=vec4(g.x*2.-1.,1.-g.y*2.,0.,1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; in vec2 at; in vec2 info; out vec4 o;
${LIGHTING}
void main(){
  float a;
  if(info.y>.5){ // 流星：uv.x 从尾到头，头亮尾淡
    float k=uv.x*.5+.5, thin=abs(uv.y)/mix(.12,.62,k);
    a=pow(k,2.2)*exp(-thin*thin*3.)+.9*exp(-dot(vec2((uv.x-.94)*16.,uv.y*1.7),vec2((uv.x-.94)*16.,uv.y*1.7))*3.);
  } else { // 四角的星芒
    float r=length(uv);
    a=exp(-r*r*46.)+.5*exp(-r*r*7.)*.35+(exp(-abs(uv.x)*34.)*(1.-abs(uv.y))+exp(-abs(uv.y)*34.)*(1.-abs(uv.x)))*.5*smoothstep(1.,.1,r);
  }
  a=min(1.,a)*info.x*clear(at);
  o=vec4(vec3(.93,.96,1.)*a,a);
}`;

export interface Stars {
  readonly meteor: Point | null; // 流星此刻的头，画布坐标
  step(seconds: number, around: Pick<Around, "width" | "height">): void;
  draw(around: Around, alpha: number): void;
  shoot(near?: Point): void; // 从 near 上方的天上往左下划
}

export function createStars({ gl, link, vertexArray, attribute, quads }: Bench, random: () => number = Math.random): Stars {
  const between = (low: number, high: number) => low + (high - low) * random();
  const { program, at } = link(VERTEX, FRAGMENT, ["canvas", "ratio", ...LIGHTING_NAMES]);
  const array = vertexArray();
  const place = new Float32Array((STARS + 1) * 16);
  const info = new Float32Array((STARS + 1) * 16);
  const placeBuffer = attribute(program, "p", 4, place, gl.DYNAMIC_DRAW);
  const infoBuffer = attribute(program, "t", 4, info, gl.DYNAMIC_DRAW);
  quads(STARS + 1);
  const stars = Array.from({ length: STARS }, () => ({ x: random(), y: 0.09 + random() ** 1.3 * 0.55, size: between(4, 10), pace: between(0.5, 1.5), phase: between(0, 6.28) }));
  let clock = random() * 100;
  let from: Point = [0, 0];
  let crossed = CROSSING;
  let nextAt = clock + between(6, 12);
  let size = { width: 1440, height: 819 };
  const reach = () => Math.min(1, size.width / 900);
  const head = (): Point => {
    const k = 1 - (1 - crossed / CROSSING) ** 1.5; // 一开始快，快灭时慢
    return [from[0] + TRAVEL[0] * k * reach(), from[1] + TRAVEL[1] * k * reach()];
  };
  const shoot = (near?: Point) => {
    if (crossed < CROSSING) return;
    // 走中间那片空着的天，不整条藏在枝条后面
    const x = near ? near[0] : size.width * between(0.6, 0.95);
    from = [Math.min(size.width * 0.84, Math.max(size.width * 0.6, x)), size.height * between(0.07, 0.17)];
    crossed = 0;
    nextAt = clock + between(12, 24);
  };
  return {
    get meteor() {
      return crossed < CROSSING ? head() : null;
    },
    shoot,
    step(seconds, { width, height }) {
      clock += seconds;
      size = { width, height };
      crossed = Math.min(CROSSING, crossed + seconds);
      if (clock > nextAt) shoot();
    },
    draw(around, alpha) {
      const { width, height, ratio } = around;
      let count = 0;
      const lay = (corner: (u: number, v: number) => Point, strong: number, kind: number) => {
        for (let i = 0; i < 4; i++) {
          const [u, v] = [i >> 1 ? 1 : -1, i & 1 ? 1 : -1];
          place.set([...corner(u, v), u, v], count * 16 + i * 4);
          info.set([strong * alpha, kind, 0, 0], count * 16 + i * 4);
        }
        count++;
      };
      const few = Math.ceil(STARS * Math.min(1, width / 1200));
      for (const { x, y, size: r, pace, phase } of stars.slice(0, few)) {
        const shine = 0.18 + 0.82 * smooth(-0.2, 1, Math.sin(clock * pace + phase)) * (0.86 + 0.14 * Math.sin(clock * 9 + phase * 7));
        lay((u, v) => [x * width + u * r, y * height + v * r], shine, 0);
      }
      if (crossed < CROSSING) {
        const [hx, hy] = head();
        const long = Math.hypot(...TRAVEL) * reach();
        const [dx, dy] = [(TRAVEL[0] / long) * reach(), (TRAVEL[1] / long) * reach()];
        const tail = long * TAIL * smooth(0, 0.4, crossed / CROSSING);
        lay((u, v) => [hx - dx * tail * (1 - u) * 0.5 - dy * v * 7, hy - dy * tail * (1 - u) * 0.5 + dx * v * 7], 1.5 * smooth(0, 0.12, crossed / CROSSING) * (1 - smooth(0.6, 1, crossed / CROSSING)), 1);
      }
      gl.useProgram(program);
      gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
      gl.uniform1f(at.ratio, ratio);
      lightUp(gl, at, around, NO_GLARE, { night: false, floor: 1 });
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, placeBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, place, 0, count * 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, infoBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, info, 0, count * 16);
      gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_SHORT, 0);
    },
  };
}
