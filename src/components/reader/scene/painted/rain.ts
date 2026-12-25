// 雨丝：位置全在着色器里按时间算，这里只给每种雨的长短、快慢和颜色。坐标为画布上的 CSS 像素
import type { Bench } from "./painter";
import type { Around } from "./wet";

export interface RainLayer {
  part: number; // 占总根数多少
  len: [number, number];
  wide: [number, number];
  speed: [number, number]; // 像素每秒
  alpha: [number, number];
  color: [number, number, number];
}
// 照亮一角的闪电：中心、半径与亮度（0–1）
export interface Glare {
  x: number;
  y: number;
  radius: number;
  strength: number;
}
export interface RainLook {
  layers: RainLayer[];
  slant: number;
  night: boolean; // 夜里只有光照到的看得清
  floor: number; // 夜里没被照到时还剩多少
}
export const NO_GLARE: Glare = { x: 0, y: 0, radius: 1, strength: 0 };

// 光照到多少、离文字多远；雨和水花共用
export const LIGHTING = `uniform vec4 lamp, glare, text[4]; uniform float night, dim;
float lampAt(vec2 q){ return lamp.w*pow(1.-smoothstep(0.,lamp.z,distance(q,lamp.xy)),1.35); }
float litAt(vec2 q){ float far=glare.w*pow(1.-smoothstep(0.,glare.z,length((q-glare.xy)*vec2(1.,1.15))),1.2); return mix(1.,clamp(lampAt(q)*1.65+far*.4+dim,0.,1.),night); }
float clear(vec2 q){ float away=999.; for(int i=0;i<4;i++){ vec4 r=text[i]; if(r.z<=r.x) continue; away=min(away,length(max(max(r.xy-q,q-r.zw),0.))); } return mix(.12,1.,smoothstep(0.,46.,away)); }`;
export const LIGHTING_NAMES = ["lamp", "glare", "text", "night", "dim"] as const;
const LAMP_REACH = 260;
export function lightUp(gl: WebGL2RenderingContext, at: Record<string, WebGLUniformLocation | null>, { lamp, text }: Around, glare: Glare, { night, floor }: Pick<RainLook, "night" | "floor">) {
  gl.uniform4f(at.lamp, lamp.x, lamp.y, LAMP_REACH, lamp.strength);
  gl.uniform4f(at.glare, glare.x, glare.y, glare.radius, glare.strength);
  gl.uniform1f(at.night, night ? 1 : 0);
  gl.uniform1f(at.dim, floor);
  const boxes = new Float32Array(16);
  text.slice(0, 4).forEach(({ left, top, right, bottom }, i) => boxes.set([left, top, right, bottom], i * 4));
  gl.uniform4fv(at.text, boxes);
}

const VERTEX = `#version 300 es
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
const FRAGMENT = `#version 300 es
precision highp float;
in float along; in float rank; in float depth; in vec2 at; in float thin; out vec4 o;
uniform vec2 alpha; uniform vec3 color; uniform float amount, part;
${LIGHTING}
void main(){
  float a=mix(alpha.x,alpha.y,depth)*smoothstep(0.,.45,along)*smoothstep(1.,.86,along)*thin*clear(at)*litAt(at);
  a*=smoothstep(0.,.12,amount*1.12-rank/part); // 依次出现、依次收住
  vec3 c=mix(color,vec3(1.,.863,.651),night*smoothstep(.12,.4,lampAt(at)));
  o=vec4(c*a,a);
}`;

export function createRain({ gl, link, vertexArray, attribute, quads }: Bench, most: number, random: () => number) {
  const { program, at } = link(VERTEX, FRAGMENT, ["canvas", "ratio", "clock", "slant", "len", "wide", "speed", "alpha", "color", "amount", "part", ...LIGHTING_NAMES]);
  const array = vertexArray();
  const seeds = new Float32Array(most * 16);
  const corners = new Float32Array(most * 8);
  for (let i = 0; i < most; i++) {
    const seed = [random(), random(), random(), i / most];
    for (let corner = 0; corner < 4; corner++) {
      seeds.set(seed, i * 16 + corner * 4);
      corners.set([corner >> 1 ? 1 : -1, corner & 1], i * 8 + corner * 2);
    }
  }
  attribute(program, "p", 4, seeds, gl.STATIC_DRAW);
  attribute(program, "t", 2, corners, gl.STATIC_DRAW);
  quads(most);
  // amount 为雨势，0–1；crowd 为屏幕小时少画多少
  return (look: RainLook, around: Around, { clock, amount, crowd, glare = NO_GLARE }: { clock: number; amount: number; crowd: number; glare?: Glare }) => {
    gl.useProgram(program);
    gl.uniform2f(at.canvas, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(at.ratio, around.ratio);
    lightUp(gl, at, around, glare, look);
    gl.uniform1f(at.clock, clock);
    gl.uniform1f(at.slant, look.slant);
    gl.uniform1f(at.amount, amount);
    gl.bindVertexArray(array);
    for (const { part, len, wide, speed, alpha, color } of look.layers) {
      gl.uniform1f(at.part, part * crowd);
      gl.uniform2f(at.len, len[0], len[1]);
      gl.uniform2f(at.wide, wide[0], wide[1]);
      gl.uniform2f(at.speed, speed[0], speed[1]);
      gl.uniform2f(at.alpha, alpha[0], alpha[1]);
      gl.uniform3f(at.color, color[0], color[1], color[2]);
      gl.drawElements(gl.TRIANGLES, Math.ceil(most * part * crowd) * 6, gl.UNSIGNED_SHORT, 0);
    }
  };
}
