// 用 WebGL2 画插画版（season-scenes.md"插画版"）：枝叶与居民共用一块画布、一个上下文。
// 枝叶是贴着图集的四边形；小猫把图贴在 kitten-rig 变形后的网格上，睁眼时在着色器里画眼睛
import { CAT, mesh, type Kitten } from "./kitten-rig";
import type { Sheet } from "./puppet";
import { tonedFragment, type Tone } from "./tone";

const VERTEX = `#version 300 es
in vec2 p; in vec2 t; uniform vec3 place; uniform vec2 canvas; uniform vec4 pose; uniform float grow; out vec2 uv;
void main(){ uv=t; vec2 q=p*grow; q=pose.xy+vec2(q.x*pose.z-q.y*pose.w, q.x*pose.w+q.y*pose.z);
  q=(place.xy+q*place.z)/canvas; gl_Position=vec4(q.x*2.-1., 1.-q.y*2., 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D tex; uniform vec2 size;
uniform float open; uniform vec2 gaze; uniform float pupil;

// 睁开的眼睛：c 中心，a 眼眶倾角，w 半宽，up / lo 上下眼睑张开的高度，r 虹膜半径，outer 外眼角在哪边
// 猫眼的要点：虹膜填满眼眶、不露眼白；瞳孔与高光按脸的朝向摆，不跟着眼眶歪
const float FACE=-.42;
vec2 turn(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(c*v.x+s*v.y, -s*v.x+c*v.y); }
vec4 eye(vec4 base, vec2 q, vec2 c, float a, float w, float up, float lo, float r, float outer){
  vec2 d=turn(q-c,a);
  float x=d.x/w, k=max(0.,1.-x*x), px=max(fwidth(d.x),.7);
  float top=-(2.+up*open)*pow(k,.52), bottom=(2.+lo*open)*pow(k,.62);
  // 半睁时外眼角先垂下来，看着是困，不是凶
  top=min(top+22.*open*(1.-open)*smoothstep(-.5,.9,x*outer)*pow(k,.35), bottom-1.);
  float show=smoothstep(0.,.08,open);
  float inside=smoothstep(-px,px,d.y-top)*smoothstep(px,-px,d.y-bottom)*step(.001,k);
  float off=max(top-d.y,d.y-bottom)+max(0.,abs(x)-.96)*w;

  // 眼周一圈浅色短毛，下方更明显
  float ring=smoothstep(11.,1.,off)*mix(.28,.5,step(0.,d.y))*open*base.a;
  base.rgb=mix(base.rgb,vec3(.985,.905,.80),ring);

  vec2 f=turn(q-c,FACE)-vec2(0.,(lo-up)*.36), look=gaze*vec2(w*.15,up*.13);
  vec2 e=(f-look)/r; float n=length(e);
  float grain=sin(atan(e.y,e.x)*9.+sin(n*7.)*1.3)*.5+sin(atan(e.y,e.x)*17.+n*5.)*.5;
  vec3 iris=mix(vec3(.34,.225,.13),vec3(.62,.44,.215),smoothstep(-.6,.35,e.y));
  iris=mix(iris,vec3(.93,.77,.45),smoothstep(.15,.9,e.y)*.9);

  iris*=1.+.025*grain;
  iris=mix(iris,vec3(.29,.17,.12),smoothstep(.76,1.05,n)*.8);
  vec3 col=mix(iris,vec3(.42,.31,.24),smoothstep(1.03,1.10,n));
  vec2 u=(f-look*1.35)/r/vec2(mix(.40,.56,pupil),mix(.62,.66,pupil)); float m=length(u), s=px/r*2.+.17;
  col=mix(col,vec3(.15,.09,.08),smoothstep(1.+s,1.-s,m));
  // 瞳孔下缘透一点暖光，不是死黑
  col+=vec3(.10,.065,.03)*smoothstep(1.,.2,length(u-vec2(.1,.75)))*step(m,1.);
  // 上眼睑的影子
  col*=mix(vec3(.50,.42,.42),vec3(1.),smoothstep(top,top+17.*open+2.,d.y));
  col*=mix(.8,1.,smoothstep(1.,.72,abs(x)));
  // 高光：一处柔和的天光压在瞳孔上缘，另一侧只留一点反光；反射比眼珠动得少
  vec2 g=(f-look*.45)/r;
  float sky=smoothstep(1.2,.7,length((g-vec2(.22,mix(.02,-.33,smoothstep(.3,.9,open))))/vec2(.20,.165)))*smoothstep(.12,.5,open);
  col=mix(col,vec3(1.,.985,.95),sky*.94);
  col=mix(col,vec3(1.,.93,.78),.30*smoothstep(1.3,.2,length((g-vec2(-.20,.44))/vec2(.26,.11))));
  base=mix(base,vec4(col,1.),inside*show);

  // 眼线：上粗下细，颜色取自原画的线条；内眼角有个深色小尖
  vec3 ink=vec3(.30,.165,.14);
  float cap=smoothstep(1.05,.97,abs(x));
  float lash=smoothstep(px,-px,abs(d.y-top+.9)-mix(1.1,2.3,sqrt(k)))*cap;
  float under=smoothstep(px,-px,abs(d.y-bottom)-mix(.9,.6,k))*cap*mix(.85,.5,k)*smoothstep(.05,.4,open);
  float xi=-x*outer, tip=smoothstep(px,-px,abs(d.y-(xi-.9)*9.)-max(0.,(1.13-xi)*9.))*step(.88,xi)*step(xi,1.13)*.85*smoothstep(.1,.5,open);
  float fold=smoothstep(1.8,.3,abs(d.y-top+6.5))*smoothstep(.75,.3,abs(x-.1*outer))*.34*open;
  base.rgb=mix(base.rgb,vec3(.62,.36,.25),fold);
  return mix(base,vec4(ink,1.),max(max(lash,under),tip)*show);
}
void main(){
  vec4 c=texture(tex,uv);
  if(open>.002){
    vec2 q=uv*size;
    c=eye(c,q,vec2(168.,295.),radians(-14.),29.5,27.,13.,27.5,-1.);
    c=eye(c,q,vec2(279.,246.),radians(-35.),34.,31.,15.5,31.5,1.);
  }
  o=c;
}`;

const LEAF_VERTEX = `#version 300 es
in vec4 p; in vec2 t; uniform vec3 place; uniform vec2 canvas; out vec2 uv; out vec2 tint;
void main(){ uv=t; tint=p.zw; vec2 q=(place.xy+p.xy*place.z)/canvas; gl_Position=vec4(q.x*2.-1., 1.-q.y*2., 0., 1.); }`;
const LEAF_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 uv; in vec2 tint; out vec4 o; uniform sampler2D tex; uniform float fade;
void main(){ vec4 c=texture(tex,uv); o=vec4(min(c.rgb*tint.x,c.a),c.a)*tint.y*fade; }`;

// 稿中坐标 → 画布像素：x, y 为稿原点所在的位置，scale 为每个稿像素的大小
export interface Place {
  x: number;
  y: number;
  scale: number;
}
export interface Sprite {
  uv: number[]; // 左上与右下，0–1
  corners: number[]; // 四个角在稿中的位置
}
export interface FoliageView {
  draw(place: Place): void; // 更新顶点并画出全部四边形
  sprite(place: Place, sprite: Sprite): void;
}
// 跟着鼠标的暖光：画布像素
export interface Lamp {
  x: number;
  y: number;
  radius: number;
  strength: number;
}
// 给天气等另写着色器的部分用（wet.ts）
export interface Bench {
  gl: WebGL2RenderingContext;
  link(vertex: string, fragment: string, names: readonly string[]): { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> };
  vertexArray(): WebGLVertexArrayObject;
  attribute(program: WebGLProgram, name: string, parts: number, data: Float32Array, usage: number): WebGLBuffer;
  quads(count: number): void; // 当前顶点数组的四边形索引
}
export interface Painter {
  resize(width: number, height: number): void;
  clear(): void;
  tone(tone: Tone | null): void; // 夜色、阴天：作用于之后画的枝叶；null 为原色
  light(lamp: Lamp, header: number, more?: { beacon?: Lamp | null; moon?: number[] | null }): void; // header 为顶栏文字背后要压暗的高度，0 为不压；beacon 为场景里另一盏灯；moon 为月亮的位置 x, y 与每个稿像素多大
  fade(alpha: number): void; // 之后画的枝叶与居民整体淡到多少
  bench: Bench;
  addFoliage(image: HTMLImageElement, sheet: Sheet, own?: boolean): FoliageView; // 枝叶，或分片的居民；own 为不受 tone 影响
  addKitten(image: HTMLImageElement): (kitten: Kitten, place: Place, pose: { x: number; y: number; angle: number }, size: number) => void;
  destroy(): void;
}

export async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export function createPainter(canvas: HTMLCanvasElement, onLost: () => void): Painter | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const link = (vertex: string, fragment: string, names: readonly string[]) => {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    // 位置固定，同一份顶点可以换着色器画
    gl.bindAttribLocation(program, 0, "p");
    gl.bindAttribLocation(program, 1, "t");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("shader");
    const at: Record<string, WebGLUniformLocation | null> = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
    return { program, at };
  };
  const cat = link(VERTEX, FRAGMENT, ["place", "canvas", "pose", "grow", "size", "open", "gaze", "pupil"]);
  const leaf = link(LEAF_VERTEX, LEAF_FRAGMENT, ["place", "canvas", "fade"]);
  const toned = new Map<Tone, typeof leaf>();
  let tinted: typeof leaf | null = null;
  let lamp: Lamp = { x: 0, y: 0, radius: 1, strength: 0 };
  let nav = 0;
  let beacon: Lamp | null = null;
  let moon: number[] | null = null;
  let faded = 1;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const attribute = (program: WebGLProgram, name: string, parts: number, data: Float32Array, usage: number) => {
    const at = gl.getAttribLocation(program, name);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, parts, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  const indices = (data: Uint16Array) => {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  const vertexArray = () => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    return array;
  };
  const textures = new Map<HTMLImageElement, WebGLTexture>(); // 几块枝叶可以共用一张图
  const upload = (image: HTMLImageElement) => {
    const known = textures.get(image);
    if (known) return known;
    const texture = gl.createTexture();
    textures.set(image, texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  const quadIndices = (count: number) => {
    const data = new Uint16Array(count * 6);
    for (let i = 0; i < count; i++) data.set([0, 1, 2, 2, 1, 3].map((corner) => i * 4 + corner), i * 6);
    return data;
  };
  const enter = ({ program, at }: typeof leaf, { x, y, scale }: Place) => {
    gl.useProgram(program);
    gl.uniform3f(at.place, x, y, scale);
    gl.uniform2f(at.canvas, canvas.width, canvas.height);
  };
  const enterLeaf = (place: Place, own: boolean) => {
    const use = own || !tinted ? leaf : tinted;
    enter(use, place);
    gl.uniform1f(use.at.fade, faded);
    if (use === leaf) return;
    gl.uniform4f(use.at.lamp, lamp.x, lamp.y, lamp.radius, lamp.strength);
    gl.uniform1f(use.at.nav, nav);
    if (use.at.beacon) gl.uniform4f(use.at.beacon, beacon?.x ?? 0, beacon?.y ?? 0, beacon?.radius ?? 1, beacon?.strength ?? 0);
    if (use.at.moon) gl.uniform3f(use.at.moon, moon?.[0] ?? 0, moon?.[1] ?? 0, moon?.[2] ?? 0);
  };
  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    resize(width, height) {
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    clear() {
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    tone(tone) {
      if (tone && !toned.has(tone)) toned.set(tone, link(LEAF_VERTEX, tonedFragment(tone), ["place", "canvas", "fade", "lamp", "nav", "beacon", "moon"]));
      tinted = tone && toned.get(tone)!;
    },
    light(next, header, more) {
      lamp = next;
      nav = header;
      beacon = more?.beacon ?? null;
      moon = more?.moon ?? null;
    },
    fade(alpha) {
      faded = alpha;
    },
    bench: { gl, link, vertexArray, attribute, quads: (count) => indices(quadIndices(count)) },
    addFoliage(image, sheet, own = false) {
      const texture = upload(image);
      const all = vertexArray();
      const uv = attribute(leaf.program, "t", 2, sheet.uv, gl.DYNAMIC_DRAW); // 正在落的叶子会换贴图位置
      const vertices = attribute(leaf.program, "p", 4, sheet.vertices, gl.DYNAMIC_DRAW);
      indices(quadIndices(sheet.quads));
      const one = vertexArray();
      const oneUv = attribute(leaf.program, "t", 2, new Float32Array(8), gl.DYNAMIC_DRAW);
      const oneVertices = attribute(leaf.program, "p", 4, new Float32Array(16), gl.DYNAMIC_DRAW);
      indices(quadIndices(1));
      const draw = (place: Place, array: WebGLVertexArrayObject, uvData: Float32Array, vertexData: Float32Array, buffers: [WebGLBuffer, WebGLBuffer]) => {
        enterLeaf(place, own);
        gl.bindVertexArray(array);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, uvData);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertexData);
        gl.drawElements(gl.TRIANGLES, (uvData.length / 8) * 6, gl.UNSIGNED_SHORT, 0);
      };
      return {
        draw(place) {
          sheet.write();
          draw(place, all, sheet.uv, sheet.vertices, [uv, vertices]);
        },
        sprite(place, { uv: [left, top, right, bottom], corners }) {
          const data = new Float32Array(16);
          for (let i = 0; i < 4; i++) data.set([corners[i * 2], corners[i * 2 + 1], 1, 1], i * 4);
          draw(place, one, new Float32Array([left, top, left, bottom, right, top, right, bottom]), data, [oneUv, oneVertices]);
        },
      };
    },
    addKitten(image) {
      const texture = upload(image);
      const array = vertexArray();
      attribute(cat.program, "t", 2, mesh.uv, gl.STATIC_DRAW);
      const positions = attribute(cat.program, "p", 2, mesh.rest, gl.DYNAMIC_DRAW);
      indices(mesh.index);
      return ({ positions: data, eyes }, place, { x, y, angle }, size) => {
        enter(cat, place);
        const { at } = cat;
        gl.uniform4f(at.pose, x, y, Math.cos(angle), Math.sin(angle));
        gl.uniform1f(at.grow, size);
        gl.uniform2f(at.size, CAT.width, CAT.height);
        gl.uniform1f(at.open, eyes.open);
        gl.uniform2f(at.gaze, eyes.gazeX, eyes.gazeY);
        gl.uniform1f(at.pupil, eyes.pupil);
        gl.bindVertexArray(array);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bindBuffer(gl.ARRAY_BUFFER, positions);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_SHORT, 0);
      };
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
