# 文章卡片改为细线框 + 四角十字标记

| 字段 | 值 |
|------|-----|
| 状态 | done（Sprint 15，已发布 76f5de7） |
| 类型 | UI 增强 |
| 优先级 | P3-Low |
| 来源 | 作者（2026-12-23） |
| 日期 | 2026-12-23 |
| 创建者 | miraclehifi |
| Feature | F-002 博客首页与阅读（增量） |

## 描述

读者端文章卡片 `PostCard` 换成 [mahialjaber.github.io](https://mahialjaber.github.io/) 首页 TOOLCHAIN 卡片的设计（作者截图指定），替换原来的虚线圆角框与双层错位悬停。

## 参考站取值与本站对应

| 项 | 参考站（`industry.css` `.blueprint` / `.corner` / `.tag`） | 本站 |
|----|------|------|
| 边框 | 1px 实线，圆角 0，底透明 | 同；颜色用 `line-strong` |
| 四角标记 | 11×11 十字、1px 线，中心压在边框角上，文字色 55% | 同；颜色用 `ink-faint` |
| 内边距 / 行距 | 22px 20px / 14px | 同（桌面、手机一致） |
| 首行 | 左标题、右侧等宽小字编号 | 左标题、右侧等宽小字日期 |
| 标签 | 直角浅底色块，内边距 3px 10px，间距 7px | 同；底 `surface-sunken`、字 `ink-muted`，保留 `#` |
| 悬停 | 同站可点击卡片：底色叠 6% 强调色、上移 3px，0.25s | 同；强调色用本站 `accent` |

不照搬：Barlow 字体与标题全大写（中文标题不适用，英文标题保持作者写法）、参考站的紫色。

## 影响范围

- `src/components/reader/PostCard.tsx`、`PostCardList.tsx`：`/posts`、`/tags/:tag` 及其分页
- 后台 `PostListItem` 不变（仍为虚线圆角框 + 双层错位），两者不再共用外框
- 设计稿 `PostCard`、`PostCard/Hover`、`PostCard/Mobile`

## 估算

- **规模**: S（1 个任务）

## 验收条件

- [x] 卡片为直角细线框，四角有十字标记，亮色 / 暗色都清楚
- [x] 标题在左、日期在右，标签为直角色块；有封面与手机布局正常
- [x] 悬停 / 键盘聚焦时底色变化并上移 3px；触屏不触发，减弱动效时不移动
