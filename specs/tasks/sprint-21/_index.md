# Sprint 21：季节 × 天气 × 昼夜的 16 种画面

**状态**: completed（2026-12-25 随本次提交发布，待真机与完整 code-review；2–4 的矢量画面用于文章页，首页由 5–9 的插画版代替）
**创建**: 2026-12-24
**Feature**: F-002 博客首页与阅读（增量 US-11，[Backlog: season-scenes](../../backlog/season-scenes.md)）
**规格**: [season-scenes.md](../../ui/pages/season-scenes.md)
**规划方式**: 增量（无新 Domain、无新依赖）。任务 1 先定公共接口，2–4 各改各的文件，并行

## 任务索引

| # | Task | 名称 | 依赖 | 状态 |
|---|------|------|------|------|
| 1 | [build-scene-stage](build-scene-stage.md) | 舞台：分层、循环、避让、四边淡色、夜色与暖光 | — | completed |
| 2 | [add-seasonal-branches](add-seasonal-branches.md) | 四季枝叶与换季过渡 | 1（接口） | completed |
| 3 | [add-scene-weather](add-scene-weather.md) | 16 种天气与点击效果 | 1（接口） | completed |
| 4 | [add-scene-residents](add-scene-residents.md) | 四种动物与小影子 | 1（接口） | completed |
| 5 | [add-painted-shade](add-painted-shade.md) | 05 树荫的插画版与可互动的小猫（先接一张，测手机流畅度） | 1 | completed |
| 6 | [add-painted-spring](add-painted-spring.md) | 春季 01–04 的插画版：成簇樱花、花瓣从枝上飘落、麻雀与小影子 | 5 | completed |
| 7 | [add-painted-summer](add-painted-summer.md) | 夏季 06 萤火、07 雷雨、08 远雷的插画版：萤火虫、阵雨、远处闪电、小影子与猫尾巴 | 5 | completed |
| 8 | [add-painted-winter](add-painted-winter.md) | 冬季 13–16 的插画版：四种积雪、落雪、流星、雪兔与小影子 | 5 | completed |
| 9 | [add-painted-autumn](add-painted-autumn.md) | 秋季 09–12 的插画版：枫枝、芦苇湖、雨夜小船、松鼠与小影子 | 5 | completed |

## DoD（Sprint 级）

- [ ] 任务 completed，测试清单全部通过
- [ ] 16 种画面逐一截图核对
- [ ] 本次新增与波及的单元、E2E、`test:build`、lint、check 通过
- [ ] Backlog 验收条件勾选
