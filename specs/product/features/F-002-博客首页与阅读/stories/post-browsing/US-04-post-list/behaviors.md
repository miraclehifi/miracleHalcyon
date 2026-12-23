# US-04 文章列表 /posts - Behaviors

## Behavior 列表

| ID | SC-ID | 场景 | 类型 |
|----|-------|------|------|
| BH-01 | SC-BROWSE-01 | 列表按发布日期倒序 | 正常 |
| BH-02 | SC-BROWSE-02 | 卡片内容与链接 | 正常 |
| BH-03 | SC-BROWSE-03 | 摘要优先用字段，否则截正文 | 正常 |
| BH-04 | SC-BROWSE-04 | 封面有则显示、无则不留空 | UI |
| BH-05 | SC-BROWSE-05 | 分页 | 边界 |
| BH-06 | SC-BROWSE-06 | 第 1 页没有单独地址 | 边界 |
| BH-07 | SC-BROWSE-07 | 超出范围的页码 | 错误 |
| BH-08 | SC-BROWSE-08 | 空列表 | 边界 |
| BH-09 | SC-BROWSE-09 | 卡片悬停效果 | UI |
| BH-10 | SC-BROWSE-10 | 标签索引 | 正常 |
| BH-11 | SC-BROWSE-11 | 滚动时两侧灯泡落下并堆住 | UI |
| BH-12 | SC-BROWSE-12 | 两侧空间不足或标签页没有灯泡 | 边界 |
| BH-13 | SC-BROWSE-13 | 减弱动效时灯泡直接堆好 | UI |
| BH-14 | SC-BROWSE-14 | 点击灯泡碎裂 | UI |
| BH-15 | SC-BROWSE-15 | 灯泡全碎后停电（彩蛋） | UI |

---

## BH-01: 列表按发布日期倒序

**SC-ID**: SC-BROWSE-01

```gherkin
Given 已发布文章 A（2026-10-01）、B（2026-10-10）、C（2026-10-05）
When 我访问 /posts
Then 依次显示 B、C、A
  And 页头显示"3 篇文章"
```

## BH-02: 卡片内容与链接

**SC-ID**: SC-BROWSE-02

```gherkin
Given 文章 "Hello" 带标签 Astro、Cloudflare
When 我查看它的卡片
Then 看到标题、右侧日期、摘要、#Astro、#Cloudflare
  And 卡片为直角细线框，四角各有一个十字标记
  And 点击卡片进入 /posts/hello，点击 #Astro 进入 /tags/astro
```

## BH-03: 摘要优先用字段，否则截正文

**SC-ID**: SC-BROWSE-03

```gherkin
Given 文章 A 摘要为"手写摘要"，文章 B 无摘要、正文以 "## 标题\n\n**粗体**文字 ![图](/img/x.jpg)" 开头
When 我访问 /posts
Then A 显示"手写摘要"
  And B 显示"标题 粗体文字"开头的纯文本，不含 #、*、![ 等符号，约 120 字以内，最多 3 行
```

## BH-04: 封面有则显示、无则不留空

**SC-ID**: SC-BROWSE-04

```gherkin
Given 文章 A 有封面，B 没有
When 我访问 /posts
Then A 卡片右侧显示 128×128 封面（object-fit: cover，带宽高属性）
  And B 卡片文字占满宽度
```

## BH-05: 分页

**SC-ID**: SC-BROWSE-05

```gherkin
Given 有 41 篇已发布文章
When 我访问 /posts
Then 显示 20 篇和页码 1、2、3，"上一页"不可用
When 我点击页码 3
Then 进入 /posts/page/3，显示 1 篇，"下一页"不可用
```

## BH-06: 第 1 页没有单独地址

**SC-ID**: SC-BROWSE-06

```gherkin
Given 有 41 篇已发布文章
When 我访问 /posts/page/1
Then 显示 404（第 1 页只有 /posts）
```

## BH-07: 超出范围的页码

**SC-ID**: SC-BROWSE-07

```gherkin
Given 有 41 篇已发布文章
When 我访问 /posts/page/4
Then 显示 404
```

## BH-08: 空列表

**SC-ID**: SC-BROWSE-08

```gherkin
Given 没有已发布文章
When 我访问 /posts
Then 显示空态文案"还没有文章"，不显示分页
```

## BH-09: 卡片悬停效果

**SC-ID**: SC-BROWSE-09

```gherkin
Given 我用鼠标访问 /posts
When 鼠标移入一张卡片
Then 卡片底色叠一层浅强调色并上移 3px（0.25s）
Given 系统开启减弱动效
When 移入卡片
Then 只变底色，不移动
Given 我用触屏
When 点按卡片
Then 底色与位置都不变
```

## BH-10: 标签索引

**SC-ID**: SC-BROWSE-10

```gherkin
Given 已发布文章标签为 Astro 25 篇、Cloudflare 2 篇、C# 与 .NET/Core 1 篇，Secret 只在草稿中
When 我访问 /posts
Then 页头下方"按标签浏览"依次为 #Astro · 25、#Cloudflare · 2、#C# 与 .NET/Core · 1，不含 Secret
When 我点击 #Cloudflare · 2
Then 进入 /tags/cloudflare
When 我访问 /posts/page/2
Then 不显示标签索引
```

## BH-11: 滚动时两侧灯泡落下并堆住

**SC-ID**: SC-BROWSE-11

```gherkin
Given 视口 1920×1080，/posts 页面可以滚动，停在页面顶部
Then 两侧没有灯泡
When 我向下滚动
Then 左右两侧各有灯泡从视口上沿外落下，数量随滚动进度增加，落到底部后堆住
When 我滚到底
Then 每侧 20 个灯泡全部落定，堆在屏幕底部，不因页脚上移，也不进入正文列
  And 页脚文字在正文列内，不被灯泡挡住
When 我再次滚动（向上或向下）
Then 落定的灯泡被弹起，重新落下后仍堆在屏幕底部，数量不减少
Given 页面内容不足一屏、无法滚动
When 我打开页面
Then 灯泡直接落下
```

## BH-12: 两侧空间不足或标签页没有灯泡

**SC-ID**: SC-BROWSE-12

```gherkin
Given 视口宽 1280（单侧不足 200px）
When 我访问 /posts 并滚到底
Then 没有灯泡，不请求物理引擎脚本
When 我把窗口拉宽到 1920
Then 灯泡出现；再缩回 1280 后消失
Given 视口宽 1920
When 我访问 /tags/astro 并滚到底
Then 没有灯泡
```

## BH-13: 减弱动效时灯泡直接堆好

**SC-ID**: SC-BROWSE-13

```gherkin
Given 系统开启减弱动效，视口 1920×1080
When 我访问 /posts，不滚动
Then 两侧直接显示堆好的灯泡，之后位置不再变化
```

## BH-14: 点击灯泡碎裂

**SC-ID**: SC-BROWSE-14

```gherkin
Given 两侧有落定的灯泡
When 我点击其中一个
Then 它变成破碎的样子并熄灭：玻璃不再有蓝色，只有灯丝保留主题色；再次点击保持破碎
  And 紧挨着它的灯泡有机会跟着碎，依次传开
  And 灯泡对读屏软件隐藏，也不能用 Tab 聚焦
```

## BH-15: 灯泡全碎后停电（彩蛋）

**SC-ID**: SC-BROWSE-15

```gherkin
Given 两侧灯泡全部落下
When 最后一个灯泡碎掉
Then 灯丝闪两下后熄灭，页面变暗，只有鼠标周围一圈是亮的，页面上的链接照常能点
  And 屏幕上方垂下一个亮着的灯泡，写着 "> lights --on"
When 我点那个灯泡，或按 Esc
Then 光从灯泡处铺开，页面恢复，碎灯泡清走，落下一批彩色灯泡，灯丝与玻璃同色系
When 我刷新页面
Then 回到普通的蓝色灯泡
Given 系统开启减弱动效
Then 不闪烁、不摇晃，只淡入淡出，彩色灯泡直接堆好
```

---

## 变更历史

| 日期 | 版本 | 变更内容 | 作者 |
|------|------|----------|------|
| 2026-10-15 | 1.0 | 初始版本 | miraclehifi |
| 2026-10-15 | 1.1 | 新增 BH-10 标签索引 | miraclehifi |
| 2026-12-23 | 1.3 | BH-02 补卡片外框，BH-09 改为底色 + 上移（post-card-blueprint） | miraclehifi |
| 2026-12-23 | 1.2 | 新增 BH-11–14 两侧灯泡 | miraclehifi |
