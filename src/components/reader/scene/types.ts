// 季节画面的公共接口（specs/ui/pages/season-scenes.md）。舞台 stage.ts 负责分层、循环、避让和暖光；
// 天气 weather.ts、居民 residents.ts 实现 SceneActor；树枝 ../growing-branches.ts 自己监听季节变化，只向舞台提供 BranchControl
import type { Season, Weather } from "../../../lib/reader/ambience";
import type { Scheme } from "../../../lib/reader/theme-toggle";

export interface Look {
  season: Season;
  weather: Weather;
  scheme: Scheme;
}
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
// 枝条上近乎水平、可以站东西的位置（视口坐标）
export interface Perch {
  x: number;
  y: number;
  angle: number; // 该处枝条与水平线的夹角（度，-90–90）
  side: "left" | "right";
}
export interface BranchControl {
  perches(): Perch[]; // 已长好的位置；没有树枝（窄屏）时为空
  blow(push: number): void; // 风，-1（向左）–1（向右），0 为停；需要持续时每帧调用
  shake(x: number, y: number, radius: number): void; // 附近的叶子晃一下
  drop(x: number, y: number): void; // 附近的叶、花、积雪落下
}
export interface Stage {
  look: Look;
  page: "home" | "article";
  width: number; // 视口尺寸（CSS 像素）；画布已按像素比缩放，直接用 CSS 像素作画
  height: number;
  ground: number; // "底部"的 y：页脚上边线，页脚不在视口内时为视口底边
  header: number | null; // 顶栏底线的 y；滚出视口时为 null
  compact: boolean; // 视口 < 768
  reduced: boolean; // 减弱动效：frame 只在需要重画时调用，seconds 为 0
  activity: number; // 0–1：文章页停止操作后渐降到 0。会动的粒子按它降低不透明度；积雪、星月等静物不受影响
  avoid: Rect[]; // 文字区；画布内容由舞台统一淡掉，居民要自己避开
  pointer: { x: number; y: number; touch: boolean } | null; // 鼠标的位置，或正按着的手指；离开窗口、抬起后为 null
  light: { x: number; y: number; radius: number; strength: number }; // 暖光；亮色主题 strength 为 0
  lit: CanvasRenderingContext2D; // 受光层：夜里被夜色盖住，只有光里看得清
  glow: CanvasRenderingContext2D; // 发光层：星、月、萤火虫、闪电
  branches: BranchControl | null;
  flash: number; // 闪电亮度 0–1，由天气写入；舞台据此减淡夜色，居民据此现身
  color(token: string, alpha?: number): string; // 令牌当前的颜色（已按主题解析），如 color("rain", 0.5)。渐变淡出要用同色 alpha 0，用 transparent 会发黑
}
export interface SceneActor {
  change(stage: Stage, from: Look | null): void; // 组合变化；首次 from 为 null。只换昼夜时粒子位置不能变
  frame(stage: Stage, seconds: number): void; // 每帧：更新并绘制。两块画布在调用前已清空
  tap(stage: Stage, x: number, y: number): void; // 点了空白处；减弱动效时不调用
}
