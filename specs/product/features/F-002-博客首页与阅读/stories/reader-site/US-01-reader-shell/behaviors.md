# US-01 读者端外壳 - Behaviors

## Behavior 列表

| ID | SC-ID | 场景 | 类型 |
|----|-------|------|------|
| BH-01 | SC-SHELL-01 | 桌面顶栏导航与当前项高亮 | 正常 |
| BH-02 | SC-SHELL-02 | 主题切换翻转并持久 | 正常 |
| BH-03 | SC-SHELL-03 | 首屏不闪主题 | 边界 |
| BH-04 | SC-SHELL-04 | 跟随系统时随系统变化 | 边界 |
| BH-05 | SC-SHELL-05 | 手机顶栏换成图标 | UI |
| BH-06 | SC-SHELL-06 | 子页底部返回上一级 | 正常 |
| BH-07 | SC-SHELL-07 | 首页不显示返回 | 边界 |
| BH-08 | SC-SHELL-08 | 不存在的路径显示 404 | 错误 |
| BH-09 | SC-SHELL-09 | 读者端无后台入口 | 边界 |
| BH-10 | SC-SHELL-10 | 站内换页过渡 | UI |
| BH-11 | SC-SHELL-11 | 滚动条样式 | UI |
| BH-12 | SC-SHELL-12 | 季节 / 天气 / 昼夜切换 | 正常 |
| BH-13 | SC-SHELL-13 | 季节与天气的默认值和记忆 | 边界 |

---

## BH-01: 桌面顶栏导航与当前项高亮

**SC-ID**: SC-SHELL-01

```gherkin
Given 我用 1440 宽屏幕访问 /posts/hello
When 我查看顶栏
Then 依次看到站点名（链接 /）、文章、书影音、摄影、GitHub、RSS、主题切换
  And "文章"带 aria-current="page" 并高亮
  And 摄影、GitHub 链接带 target="_blank" 与 rel="noopener noreferrer"
```

## BH-02: 主题切换翻转并持久

**SC-ID**: SC-SHELL-02

```gherkin
Given 我从未切换过主题，系统为亮色
When 我点击主题切换
Then 暗色以按钮为圆心扩散覆盖整页，按钮名称为"主题：暗色"
When 我再点击
Then 变回亮色，按钮名称为"主题：亮色"
When 我刷新页面或进入另一读者页
Then 保持上次选择

Given 我的系统设置了"减少动态效果"，或浏览器不支持 View Transitions
When 我点击主题切换
Then 主题直接切换，没有扩散动画
```

## BH-03: 首屏不闪主题

**SC-ID**: SC-SHELL-03

```gherkin
Given 我上次选择了暗色，系统为亮色
When 我打开任意读者页
Then 首次绘制即为暗色（html 在样式加载前已带暗色标记）
```

## BH-04: 跟随系统时随系统变化

**SC-ID**: SC-SHELL-04

```gherkin
Given 我从未切换过主题（跟随系统）
When 系统从亮色切到暗色
Then 页面无需刷新即变为暗色
```

## BH-05: 手机顶栏换成图标

**SC-ID**: SC-SHELL-05

```gherkin
Given 我用 390 宽屏幕访问任意读者页
When 我查看顶栏
Then 文章、书影音显示为带无障碍名称的图标，GitHub、RSS 不显示
  And 每个可点区域不小于 44×44
```

## BH-06: 子页底部返回上一级

**SC-ID**: SC-SHELL-06

```gherkin
Given 我在 /posts/hello
When 我点击底部 "> cd .."
Then 跳转到 /posts
Given 我在 /posts 或 /tags/astro
When 我点击 "> cd .."
Then 跳转到 /
```

## BH-07: 首页不显示返回

**SC-ID**: SC-SHELL-07

```gherkin
Given 我在 /
When 我滚到底部
Then 不显示 "> cd .."
```

## BH-08: 不存在的路径显示 404

**SC-ID**: SC-SHELL-08

```gherkin
Given 路径 /media、/rss.xml、/nope 都没有页面
When 我访问其中任一
Then 返回 HTTP 404 与读者端 404 页（带顶栏与"回首页"链接）
```

## BH-09: 读者端无后台入口

**SC-ID**: SC-SHELL-09

```gherkin
Given 我在任意读者页
When 我查找页面中的链接
Then 没有指向 /admin 的链接
```

## BH-10: 站内换页过渡

**SC-ID**: SC-SHELL-10

```gherkin
Given 我在 /posts，浏览器支持跨文档 View Transitions
When 我点顶栏站点名或文章卡片进入另一读者页
Then 旧页内容淡出，新页内容从下方 8px 上移淡入
  And 顶栏保持不动，只有当前项高亮交叉淡化
When 我点浏览器后退
Then 同样有过渡

Given 我滚到页面底部（顶栏已不在视口内）
When 我点 `> cd ..`
Then 顶栏随主体一起淡入，不从屏幕外飞入

Given 我的系统设置了"减少动态效果"
When 我换页
Then 只有淡入淡出，没有位移

Given 我在 /posts
When 我点顶栏"书影音"，再点"文章"回来
Then 两次都直接跳转，没有页面过渡（书影音页自带入场动效）

Given 我打开主题切换
When 圆形扩散进行中
Then 顶栏与页面一起被扩散覆盖（页面过渡的分层不影响主题切换）
```

## BH-11: 滚动条样式

**SC-ID**: SC-SHELL-11

```gherkin
Given 我用鼠标设备打开一个可以滚动的页面
When 我滚动页面
Then 右侧立即浮出一根半透明圆角细条，没有箭头和轨道
When 我停下约 1 秒
Then 细条淡出

When 我把鼠标移到滚动条位置
Then 细条浮出并变粗，露出浅色轨道，且一直保持
When 我把鼠标移开
Then 约 1 秒后淡出

When 我切换亮 / 暗主题
Then 细条亮色时为半透明黑，暗色时为半透明白

Given 页面内有自己的滚动区域（如代码块、后台编辑区）
When 我滚动该区域
Then 只有该区域的滚动条浮出

Given 我用触屏手机访问
When 我滚动页面
Then 使用系统自带的滚动条，不占版面宽度
```

## BH-12: 季节 / 天气 / 昼夜切换

**SC-ID**: SC-SHELL-12

```gherkin
Given 当前是冬天、晴、亮色主题，我在任意读者页
When 我查看页脚
Then 看到"冬 · 晴 · 昼"
When 我点开它
Then 在上方出现面板：季节、天气、昼夜、"显示季节与天气"

When 我点"下一季：春"
Then 季节变为春，按钮变为"下一季：夏"；没有跳选其他季节或后退的入口
When 我很快地连点两次
Then 依次经过夏、秋，中间的季不会被跳过
When 我点"自动"
Then 从秋前进到冬（当季），同样一季一季走

When 我选天气"阴"
Then 天气变为阴，季节与昼夜不变

When 我在面板里选"夜"
Then 页面变为暗色，顶栏按钮名称同步为"主题：暗色"
When 我点顶栏的主题切换
Then 面板同步为"昼"
When 我选"跟随系统"
Then 页面回到系统配色，之后随系统变化

When 我按 Esc、点面板以外的地方，或把焦点移出面板
Then 面板关闭；按 Esc 时焦点回到页脚入口

Given 我的系统设置了"减少动态效果"
When 季节需要连走几步
Then 立即到达，不停留

Given 我在后台 /admin
Then 没有这个入口，也没有季节与天气
```

## BH-13: 季节与天气的默认值和记忆

**SC-ID**: SC-SHELL-13

```gherkin
Given 我从未切换过
When 北京时间是 3–5 月 / 6–8 月 / 9–11 月 / 12–2 月
Then 季节为春 / 夏 / 秋 / 冬
  And 天气在同一个北京日期内对所有读者相同

Given 我把季节换到春、天气选了阴
When 我刷新或进入另一读者页
Then 仍是春、阴，首次绘制前就已生效
When 我关闭标签页，重新打开网站
Then 季节与天气回到自动

Given 我关闭了"显示季节与天气"
When 我刷新、换页或下次再来
Then 仍是关闭，页脚显示"季节天气已关"，季节与天气不可操作，可以重新打开

Given 浏览器禁止网站存储
When 我打开读者页
Then 按自动值显示，切换只在当前页面有效
```

---

## 变更历史

| 日期 | 版本 | 变更内容 | 作者 |
|------|------|----------|------|
| 2026-10-15 | 1.0 | 初始版本 | miraclehifi |
| 2026-12-10 | 1.1 | 新增 BH-10 站内换页过渡（[page-transitions](../../../../../../backlog/page-transitions.md)） | miraclehifi |
| 2026-12-24 | 1.2 | 新增 BH-11 滚动条样式（[scrollbar-style](../../../../../../backlog/scrollbar-style.md)） | miraclehifi |
| 2026-12-24 | 1.3 | 新增 BH-12、BH-13 季节 / 天气 / 昼夜切换（[season-weather-switch](../../../../../../backlog/season-weather-switch.md)） | miraclehifi |
