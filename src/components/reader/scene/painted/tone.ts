// 枝叶的夜色与阴天（season-scenes.md"质感"）：换昼夜、换天气只换着色器，图集不变。
// 算法与参数同设计稿（references/season-paint/scenes/kit.mjs 的 nightLeaf、dullLeaf）
export type Tone =
  | { kind: "night"; stops: [number, string][]; keep: number; dim: number; warm: [number, number, number]; core?: [number, number, number]; beacon?: boolean; moon?: boolean } // 亮度 → 夜色；keep 为留下多少原色；灯照到处回到原色并偏暖；core 为贴着灯的亮处再往白里提多少，有它时灯前面压暗的花（Foliage 的 ahead）不染暖色；beacon 为场景里另有一盏灯；moon 为月亮前面的压成剪影、旁边的镀一层月光
  | { kind: "dull"; saturation: number; brightness: number; tint: [number, number, number] }
  | { kind: "lamp"; warm: [number, number, number]; lift: [number, number, number] }; // 图集自带夜色，只在灯照到处偏暖

export const SPRING_NIGHT = { kind: "night", stops: [[0, "#0f162a"], [0.3, "#212948"], [0.6, "#4a4c74"], [0.85, "#73769e"], [1, "#9da3c6"]], keep: 0.26, dim: 0.5, warm: [1.02, 0.955, 0.97], core: [0.85, 0.7, 0.5] } satisfies Tone;
export const SPRING_RAIN = { kind: "dull", saturation: 0.84, brightness: 0.965, tint: [-4, -1, 3] } satisfies Tone;
export const SUMMER_NIGHT = { kind: "night", stops: [[0, "#0a1420"], [0.3, "#132637"], [0.55, "#234052"], [0.8, "#3d5c6c"], [1, "#76919c"]], keep: 0.28, dim: 0.42, warm: [1.02, 0.87, 0.66] } satisfies Tone;
export const WINTER_LAMP = { kind: "lamp", warm: [1.42, 1.02, 0.6], lift: [0.2, 0.1, 0] } satisfies Tone;
export const SUMMER_RAIN = { kind: "dull", saturation: 0.8, brightness: 0.86, tint: [-6, 0, 6] } satisfies Tone;

export const AUTUMN_NIGHT = { kind: "night", stops: [[0, "#0c1120"], [0.3, "#1b213b"], [0.55, "#373352"], [0.8, "#4d4262"], [1, "#72678a"]], keep: 0.4, dim: 0.52, warm: [1.02, 0.87, 0.66], moon: true } satisfies Tone;
export const AUTUMN_RAIN_NIGHT = { ...AUTUMN_NIGHT, keep: 0.5, moon: false, beacon: true } satisfies Tone;

const f = (value: number) => value.toFixed(4);
const vec = (values: number[]) => `vec3(${values.map(f).join(",")})`;
const color = (hex: string) => vec([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

// 数值同设计稿（references/season-paint/autumn/compose.mjs 的 moonlit、sink），距离按稿像素
const MOONLIGHT = `
  if(moon.z>0.){
    float far=distance(here,moon.xy)/moon.z, glow=pow(1.-smoothstep(20.,430.,far),1.5)*smoothstep(60.,96.,far)*smoothstep(.2745,.5882,(done.r+done.g+done.b)/3.);
    done*=1.-.62*(1.-smoothstep(54.,104.,far));
    done=mix(done,vec3(.9255,.8392,.7216),glow*.5);
    float sunk=1.-.26*smoothstep(170.,480.,far)*step(canvas.x*.5,here.x);
    done*=vec3(sunk,sunk,mix(sunk,1.,.25));
  }`;

export function tonedFragment(tone: Tone): string {
  const mapped =
    tone.kind === "dull"
      ? `vec3 done=mix(vec3(l),c,${f(tone.saturation)})*${f(tone.brightness)}+${vec(tone.tint.map((v) => v / 255))};`
      : tone.kind === "lamp"
        ? `float near=lamp.w*pow(1.-smoothstep(0.,lamp.z,distance(vec2(gl_FragCoord.x,canvas.y-gl_FragCoord.y),lamp.xy)),1.35);
  vec3 done=mix(c,min(vec3(1.),c*${vec(tone.warm)}+${vec(tone.lift)}),near);`
        : `vec3 dark=${color(tone.stops[0][1])};
  ${tone.stops.slice(1).map(([at, hex], i) => `dark=mix(dark,${color(hex)},clamp((l-${f(tone.stops[i][0])})/${f(at - tone.stops[i][0])},0.,1.));`).join("\n  ")}
  vec3 done=mix(dark,c*vec3(1.,1.,1.12)*${f(tone.dim)},${f(tone.keep)});
  vec2 here=vec2(gl_FragCoord.x,canvas.y-gl_FragCoord.y);
  if(nav>0.) done*=1.-.34*(1.-smoothstep(nav*.56,nav,here.y));
  float near=lamp.w*pow(1.-smoothstep(0.,lamp.z,distance(here,lamp.xy)),1.35);${tone.beacon ? "\n  near=max(near,beacon.w*pow(1.-smoothstep(0.,beacon.z,distance(here,beacon.xy)),1.35));" : ""}
${tone.core ? "\n  float open=smoothstep(.62,.86,tint.x); near*=open; done*=mix(vec3(1.07,.93,1.08),vec3(1.),open);" : ""}
  done=mix(done,min(vec3(1.),c*${vec(tone.warm)}+vec3(.0235,.0078,0.)),clamp(near*1.15,0.,1.));${tone.core ? `
  done+=(1.-done)*${vec(tone.core)}*smoothstep(.42,.95,near)*smoothstep(.4,.85,l);` : ""}${tone.moon ? MOONLIGHT : ""}`;
  return `#version 300 es
precision highp float;
in vec2 uv; in vec2 tint; out vec4 o; uniform sampler2D tex; uniform vec2 canvas; uniform float fade; uniform vec4 lamp; uniform float nav;${tone.kind === "night" && tone.beacon ? " uniform vec4 beacon;" : ""}${tone.kind === "night" && tone.moon ? " uniform vec3 moon;" : ""}
void main(){
  vec4 s=texture(tex,uv);
  vec3 c=s.a>.004?min(s.rgb/s.a*tint.x,vec3(1.)):vec3(0.);
  float l=dot(c,vec3(.3,.59,.11));
  ${mapped}
  o=vec4(clamp(done,0.,1.)*s.a,s.a)*tint.y*fade;
}`;
}
