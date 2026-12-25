// 天气（season-scenes.md"16 种组合"）：按配方组合各种元素，处理过渡与点击。各元素见 weather/
import type { SceneActor } from "./types";
import { createCover } from "./weather/cover";
import { createDapple } from "./weather/dapple";
import { createFireflies } from "./weather/fireflies";
import { createFlutter } from "./weather/flutter";
import { between } from "./weather/kit";
import { createLitter } from "./weather/litter";
import { createMoon } from "./weather/moon";
import { createRain } from "./weather/rain";
import { RECIPES } from "./weather/recipes";
import { createLightning, createMeteors, createStars } from "./weather/sky";
import { createSnow } from "./weather/snow";
import { createWater } from "./weather/water";
import { type Air, createWind } from "./weather/wind";

const WAKE_SECONDS = 0.6; // 文章页恢复活动时粒子淡入

export function createWeather(): SceneActor {
  const air: Air = { wind: 0 };
  const water = createWater();
  const rain = createRain(water);
  const snow = createSnow();
  const cover = createCover(water);
  const wind = createWind(air);
  const moon = createMoon();
  const flutter = createFlutter(air, moon.moon);
  const litter = createLitter(water);
  const fireflies = createFireflies();
  const meteors = createMeteors();
  // 绘制顺序：影子在最下，积雪、积叶在雨雪之上
  const elements = [createDapple(), createStars(), moon, createLightning(), wind, rain, snow, flutter, cover, litter, fireflies];
  let shown = 0;
  let still: boolean | null = null; // 当前是否按减弱动效摆好

  const aim: SceneActor["change"] = (stage, from) => {
    const { season, weather, scheme } = stage.look;
    const turned = from && (from.season !== season || from.weather !== weather);
    const snap = stage.reduced || !turned;
    still = stage.reduced;
    if (!from) shown = stage.activity;
    if (!from || snap) water.clear();
    for (const element of elements) element.aim(stage, RECIPES[`${season}-${weather}-${scheme}`], snap);
  };

  return {
    change: aim,
    frame(stage, elapsed) {
      const seconds = Math.max(0, elapsed); // 刚唤醒的第一帧，时间戳可能早于起点
      if (still !== stage.reduced) aim(stage, null);
      shown = stage.reduced ? 1 : Math.min(stage.activity, shown + seconds / WAKE_SECONDS);
      for (const element of elements) element.frame(stage, seconds, shown);
      water.frame(stage, seconds, shown);
      meteors.frame(stage, seconds, shown);
    },
    tap(stage, x, y) {
      const { season, weather, scheme } = stage.look;
      const recipe = RECIPES[`${season}-${weather}-${scheme}`];
      const perches = stage.branches?.perches() ?? [];
      if (recipe.rain) {
        if (recipe.rain.splash > 0.5) water.splash(x, y, 18, 340, 1.5);
        water.ripple(x, y, recipe.rain.splash > 0.5 ? 46 : 74, 3);
      }
      if (recipe.lightning) stage.branches?.shake(x, y, 260);
      if (recipe.wind) {
        wind.puff(x, y);
        flutter.push(x, y, 380);
      }
      if (recipe.litter === "pile") litter.stir(x);
      if (recipe.fireflies) fireflies.scatter(x, y);
      if (recipe.moon) flutter.pass();
      else if (recipe.flutter && !recipe.rain && !perches.length) flutter.shed(x, y);
      if (recipe.stars && season === "winter") meteors.launch(stage, x, y + between(-20, 0));
      if (recipe.snow && scheme === "dark") snow.shove(x, y);
      else if (season === "winter" && scheme === "light") {
        // 从最近的枝头落下；没有树枝时就在点击处
        const far = (perch: { x: number; y: number }) => Math.hypot(perch.x - x, perch.y - y);
        const perch = perches.reduce((near, next) => (far(next) < far(near) ? next : near), perches[0]);
        if (perch && far(perch) < 260) snow.crumble(perch.x, perch.y);
        else snow.crumble(x, y);
      }
    },
  };
}
